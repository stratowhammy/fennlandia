import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  CalendarClock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  MessageSquare,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  apiDeleteClassSubmissions,
  apiFetchSubmissionPdfBlob,
  apiGetClassSubmissions,
  apiGetSubmissionMessages,
  apiPostSubmissionMessage,
  apiRotateSubmission,
  apiUpdateClassExpiration,
  downloadClassAllNotesPdf,
  downloadSectionNotesPdf,
  downloadStudentAllNotesPdf,
  type ClassroomSummary,
  type PdfSubmissionSummary,
  type SectionSubmissionGroup,
  type SubmissionMessage,
} from '../api/client';

interface TeacherPaperWorkPanelProps {
  classes: ClassroomSummary[];
  selectedClassId: string;
  isAdmin?: boolean;
  onSelectClass: (id: string) => void;
  onClassUpdated?: () => void | Promise<void>;
  onNotify: (msg: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const TeacherPaperWorkPanel: React.FC<TeacherPaperWorkPanelProps> = ({
  classes,
  selectedClassId,
  isAdmin = false,
  onSelectClass,
  onClassUpdated,
  onNotify,
}) => {
  const [submissions, setSubmissions] = useState<PdfSubmissionSummary[]>([]);
  const [bySection, setBySection] = useState<SectionSubmissionGroup[]>([]);
  const [activeSectionKey, setActiveSectionKey] = useState<string>('all');
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [messages, setMessages] = useState<SubmissionMessage[]>([]);
  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expEnabled, setExpEnabled] = useState(true);
  const [expDate, setExpDate] = useState('');
  const [savingExp, setSavingExp] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const selectedClass = classes.find((c) => c.id === selectedClassId) ?? null;

  useEffect(() => {
    setExpEnabled(selectedClass?.notesExpirationEnabled !== false);
    setExpDate(selectedClass?.notesExpiresAt ? selectedClass.notesExpiresAt.slice(0, 10) : '');
  }, [selectedClass?.id, selectedClass?.notesExpirationEnabled, selectedClass?.notesExpiresAt]);

  const loadSubmissions = useCallback(async () => {
    if (!selectedClassId) {
      setSubmissions([]);
      setBySection([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiGetClassSubmissions(selectedClassId);
      setSubmissions(res.submissions);
      setBySection(res.bySection);
    } catch {
      onNotifyRef.current('Could not load student PDF submissions.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    setActiveSectionKey('all');
    setActiveSubId(null);
    setMessages([]);
    void loadSubmissions();
  }, [loadSubmissions]);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleSubmissions = submissions.filter((s) => {
    if (activeSectionKey !== 'all' && `${s.appId}::${s.sectionId}` !== activeSectionKey) {
      return false;
    }
    if (!normalizedSearch) return true;
    const haystack = [
      s.accountNumber,
      s.sectionTitle,
      s.originalFilename,
      s.studentNote,
      s.ocrText ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  });

  const activeSub = submissions.find((s) => s.id === activeSubId) ?? null;

  const openSubmission = async (sub: PdfSubmissionSummary) => {
    setActiveSubId(sub.id);
    setPdfLoading(true);
    setMessages([]);
    try {
      const [blob, msgRes] = await Promise.all([
        apiFetchSubmissionPdfBlob(sub.id),
        apiGetSubmissionMessages(sub.id),
      ]);
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      const url = URL.createObjectURL(blob);
      setPdfBlobUrl(url);
      setMessages(msgRes.messages);
    } catch {
      onNotify('Could not open this student PDF.');
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!activeSub) return;
    try {
      const blob = await apiFetchSubmissionPdfBlob(activeSub.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeSub.originalFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      onNotify('Could not download PDF.');
    }
  };

  const handleRotate = async () => {
    if (!activeSub) return;
    setRotating(true);
    try {
      const res = await apiRotateSubmission(activeSub.id, 90);
      const blob = await apiFetchSubmissionPdfBlob(activeSub.id);
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl(URL.createObjectURL(blob));
      setSubmissions((prev) =>
        prev.map((s) => (s.id === activeSub.id ? { ...s, sizeBytes: res.sizeBytes } : s))
      );
      onNotify(`Rotated student #${activeSub.accountNumber}'s PDF 90° clockwise.`);
    } catch {
      onNotify('Could not rotate PDF.');
    } finally {
      setRotating(false);
    }
  };

  const handleOpenNewTab = () => {
    if (!pdfBlobUrl) return;
    window.open(pdfBlobUrl, '_blank', 'noopener,noreferrer');
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSub || !draftMsg.trim()) return;
    setSending(true);
    try {
      const res = await apiPostSubmissionMessage(activeSub.id, draftMsg.trim());
      setMessages((prev) => [...prev, res.message]);
      setDraftMsg('');
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === activeSub.id
            ? { ...s, messageCount: s.messageCount + 1, latestMessage: res.message }
            : s
        )
      );
      onNotify(`Feedback sent to student #${activeSub.accountNumber}!`);
    } catch {
      onNotify('Could not send feedback message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 4 Columns: Class, Sections, and Turned-In Students */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-700">Class:</label>
            <button
              type="button"
              onClick={() => void loadSubmissions()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Refresh
            </button>
          </div>
          <select
            value={selectedClassId}
            onChange={(e) => onSelectClass(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.studentCount} students){c.archived ? ' [Archived]' : ''}
              </option>
            ))}
          </select>

          {/* Bulk Export Notes Controls */}
          {selectedClass && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Export Notes (PDF)
              </div>
              <button
                type="button"
                disabled={submissions.length === 0}
                onClick={() => {
                  downloadClassAllNotesPdf(selectedClass.id)
                    .then(() => onNotify(`Downloaded all notes for ${selectedClass.name}.`))
                    .catch((e) => onNotify((e as Error).message));
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export All Class Notes
              </button>
              {activeSectionKey !== 'all' && (() => {
                const [appIdPart, sectionIdPart] = activeSectionKey.split('::');
                const sec = bySection.find((g) => g.appId === appIdPart && g.sectionId === sectionIdPart);
                return (
                  <button
                    type="button"
                    onClick={() => {
                      downloadSectionNotesPdf(selectedClass.id, sectionIdPart, appIdPart)
                        .then(() => onNotify(`Downloaded class notes for ${sec?.sectionTitle ?? sectionIdPart}.`))
                        .catch((e) => onNotify((e as Error).message));
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Section Notes
                  </button>
                );
              })()}
            </div>
          )}

          {/* Notes Expiration & Auto-Archive Settings */}
          {selectedClass && (
            <div className="pt-2 border-t border-slate-100 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <CalendarClock className="w-3 h-3" /> Notes Expiration
                </span>
                {selectedClass.archived && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                    <Archive className="w-3 h-3" /> Archived
                  </span>
                )}
              </div>
              <label className="flex items-center gap-1.5 text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={expEnabled}
                  onChange={(e) => setExpEnabled(e.target.checked)}
                />
                Auto-delete notes & archive class on date
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={expDate}
                  disabled={!expEnabled}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={savingExp}
                  onClick={async () => {
                    setSavingExp(true);
                    try {
                      await apiUpdateClassExpiration(selectedClass.id, {
                        enabled: expEnabled,
                        expiresAt: expEnabled ? (expDate || null) : null,
                        archived: selectedClass.archived && !expEnabled ? false : undefined,
                      });
                      onNotify(
                        expEnabled
                          ? `Updated notes expiration date for ${selectedClass.name}.`
                          : `Auto-expiration turned off for ${selectedClass.name}.`
                      );
                      await onClassUpdated?.();
                    } catch (err) {
                      onNotify((err as Error).message);
                    } finally {
                      setSavingExp(false);
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Permanently delete ALL uploaded notes for "${selectedClass.name}"? This cannot be undone.`)) {
                      return;
                    }
                    try {
                      const res = await apiDeleteClassSubmissions(selectedClass.id);
                      onNotify(`Deleted ${res.deletedCount} note file(s) from ${selectedClass.name}.`);
                      setActiveSubId(null);
                      setMessages([]);
                      await loadSubmissions();
                    } catch (err) {
                      onNotify((err as Error).message);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Delete All Class Notes (Admin)
                </button>
              )}
            </div>
          )}

          <div className="pt-1 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <FolderOpen className="w-3 h-3" /> Sections With PDFs
            </div>
            <button
              type="button"
              onClick={() => setActiveSectionKey('all')}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between cursor-pointer ${
                activeSectionKey === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <span>All Sections</span>
              <span className="font-mono tabular-nums">{submissions.length}</span>
            </button>
            {bySection.map((sec) => {
              const key = `${sec.appId}::${sec.sectionId}`;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSectionKey(key)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer ${
                    activeSectionKey === key ? 'bg-blue-600 text-white font-bold' : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <span className="truncate">{sec.sectionTitle}</span>
                  <span className="font-mono text-[10px] tabular-nums shrink-0">
                    {sec.studentAccounts.length} {sec.studentAccounts.length === 1 ? 'student' : 'students'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-2">
          <div className="text-xs font-bold text-slate-800">
            Turned-In Student PDFs ({visibleSubmissions.length})
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student #, file, note, or text..."
              aria-label="Search student submissions"
              className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] focus:outline-none focus:border-blue-600"
            />
          </div>
          {loading ? (
            <div className="text-xs text-slate-500">Loading submissions...</div>
          ) : visibleSubmissions.length === 0 ? (
            <div className="text-xs text-slate-500 py-4 text-center">
              No students have turned in a PDF here yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {visibleSubmissions.map((sub) => {
                const selected = sub.id === activeSubId;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => void openSubmission(sub)}
                    className={`w-full text-left rounded-xl border p-2.5 transition cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-black text-slate-900">
                        Student #{sub.accountNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 tabular-nums">
                        <MessageSquare className="w-3 h-3" /> {sub.messageCount}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-blue-700 truncate mt-0.5">
                      {sub.sectionTitle}
                    </div>
                    <div className="text-[11px] text-slate-700 truncate mt-0.5">
                      {sub.originalFilename} ({formatBytes(sub.sizeBytes)})
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(sub.createdAt).toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Right 8 Columns: Inline PDF Reader & Direct Feedback Box */}
      <section className="lg:col-span-8">
        {!activeSub ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500 shadow-xs">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            Select a student PDF from the left to read it here and send feedback.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="min-w-0">
                <div className="text-sm font-black text-slate-900">
                  Student #{activeSub.accountNumber} — {activeSub.sectionTitle}
                </div>
                <div className="text-xs text-slate-600 truncate">
                  {activeSub.originalFilename} ({formatBytes(activeSub.sizeBytes)})
                </div>
                {activeSub.studentNote && (
                  <div className="text-xs text-slate-700 italic mt-0.5">
                    Student note: “{activeSub.studentNote}”
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={rotating}
                  onClick={() => void handleRotate()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-bold cursor-pointer"
                  title="Rotate this PDF 90° clockwise"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                  Rotate 90°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadStudentAllNotesPdf(activeSub.accountNumber)
                      .then(() => onNotify(`Downloaded all notes for student #${activeSub.accountNumber}.`))
                      .catch((e) => onNotify((e as Error).message));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  title="Download every chapter/section PDF uploaded by this student"
                >
                  <Download className="w-3.5 h-3.5" />
                  All Student Notes
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  disabled={!pdfBlobUrl}
                  onClick={handleOpenNewTab}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-45 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open
                </button>
              </div>
            </div>

            {/* Inline PDF Reader */}
            <div className="w-full h-[420px] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
              {pdfLoading ? (
                <span className="text-xs text-slate-500">Loading PDF document...</span>
              ) : pdfBlobUrl ? (
                <object
                  data={pdfBlobUrl}
                  type="application/pdf"
                  className="w-full h-full"
                  aria-label="Student Paper Work PDF"
                >
                  <iframe
                    src={pdfBlobUrl}
                    title="Student Paper Work PDF"
                    className="w-full h-full"
                  />
                </object>
              ) : (
                <span className="text-xs text-slate-500">PDF preview unavailable — click Download PDF.</span>
              )}
            </div>

            {activeSub.ocrText && activeSub.ocrText.trim().length > 0 && (
              <details className="bg-blue-50/60 border border-blue-200 rounded-xl px-3 py-2 text-xs">
                <summary className="font-bold text-blue-950 cursor-pointer select-none flex items-center justify-between gap-2">
                  <span>Recognized Text (OCR)</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void navigator.clipboard?.writeText(activeSub.ocrText ?? '');
                      onNotify('Copied recognized text to clipboard.');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-blue-300 hover:bg-blue-100 text-[10px] font-bold text-blue-800 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy Text
                  </button>
                </summary>
                <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[11px] text-slate-800 max-h-48 overflow-y-auto bg-white border border-blue-100 rounded-lg p-2.5">
                  {activeSub.ocrText}
                </pre>
              </details>
            )}

            {/* Direct Teacher Feedback Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                Direct Feedback Messages ({messages.length})
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No feedback sent yet. Write a note below for student #{activeSub.accountNumber}.
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg px-3 py-2 text-xs border ${
                        m.senderRole === 'student'
                          ? 'bg-white border-slate-200 text-slate-800 mr-8'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-950 ml-8'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase opacity-75">
                        {m.senderRole === 'student' ? `Student #${m.senderAccountNumber}` : 'Teacher'} •{' '}
                        {new Date(m.createdAt).toLocaleString()}
                      </div>
                      <div className="mt-0.5 whitespace-pre-wrap">{m.body}</div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendFeedback} className="space-y-2">
                <textarea
                  value={draftMsg}
                  onChange={(e) => setDraftMsg(e.target.value)}
                  rows={2}
                  placeholder="Write feedback on this paper work..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-emerald-600"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sending || !draftMsg.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sending ? 'Sending...' : 'Send Feedback'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
