import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import {
  apiDeleteSubmission,
  apiFetchSubmissionPdfBlob,
  apiGetMySubmissions,
  apiGetSubmissionMessages,
  apiPostSubmissionMessage,
  apiUploadPdfSubmission,
  type AppId,
  type PdfSubmissionSummary,
  type SubmissionMessage,
} from '../api/client';

interface StudentPaperWorkPanelProps {
  appId: AppId;
  sectionId: string;
  sectionTitle: string;
  onCountChange?: (count: number, messageCount: number) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export const StudentPaperWorkPanel: React.FC<StudentPaperWorkPanelProps> = ({
  appId,
  sectionId,
  sectionTitle,
  onCountChange,
}) => {
  const [submissions, setSubmissions] = useState<PdfSubmissionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [viewingId, setViewingId] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [messagesBySub, setMessagesBySub] = useState<Record<string, SubmissionMessage[]>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetMySubmissions({ appId, sectionId });
      setSubmissions(res.submissions);
      const totalMsgs = res.submissions.reduce((acc, s) => acc + s.messageCount, 0);
      onCountChange?.(res.submissions.length, totalMsgs);
      for (const s of res.submissions) {
        apiGetSubmissionMessages(s.id)
          .then((m) => setMessagesBySub((prev) => ({ ...prev, [s.id]: m.messages })))
          .catch(() => {});
      }
    } catch {
      setError('Could not load your turned-in work right now.');
    } finally {
      setLoading(false);
    }
  }, [appId, sectionId, onCountChange]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!selectedFile) {
      setError('Please choose a PDF file first.');
      return;
    }
    if (!selectedFile.name.toLowerCase().endsWith('.pdf') && selectedFile.type !== 'application/pdf') {
      setError('Only PDF documents (.pdf) can be uploaded.');
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('Please keep PDF uploads at 10 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const dataBase64 = await fileToBase64(selectedFile);
      await apiUploadPdfSubmission({
        appId,
        sectionId,
        sectionTitle,
        filename: selectedFile.name,
        dataBase64,
        studentNote: note.trim(),
      });
      setSelectedFile(null);
      setNote('');
      const inputEl = document.getElementById('student-pdf-input') as HTMLInputElement | null;
      if (inputEl) inputEl.value = '';
      setSuccessMsg('Your paper work PDF has been turned in!');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleViewToggle = async (sub: PdfSubmissionSummary) => {
    if (viewingId === sub.id) {
      setViewingId(null);
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        setBlobUrl(null);
      }
      return;
    }
    setError(null);
    try {
      const blob = await apiFetchSubmissionPdfBlob(sub.id);
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      const url = URL.createObjectURL(blob);
      setBlobUrl(url);
      setViewingId(sub.id);
    } catch {
      setError('Could not open this PDF preview.');
    }
  };

  const handleDownload = async (sub: PdfSubmissionSummary) => {
    try {
      const blob = await apiFetchSubmissionPdfBlob(sub.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sub.originalFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Could not download this PDF.');
    }
  };

  const handleOpenNewTab = async (sub: PdfSubmissionSummary) => {
    try {
      const blob = await apiFetchSubmissionPdfBlob(sub.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError('Could not open PDF in a new tab.');
    }
  };

  const handleDelete = async (subId: string) => {
    try {
      await apiDeleteSubmission(subId);
      if (viewingId === subId) {
        setViewingId(null);
        if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
          setBlobUrl(null);
        }
      }
      await refresh();
    } catch {
      setError('Could not remove this upload.');
    }
  };

  const handleReply = async (subId: string) => {
    const text = (replyDrafts[subId] ?? '').trim();
    if (!text) return;
    try {
      const res = await apiPostSubmissionMessage(subId, text);
      setMessagesBySub((prev) => ({
        ...prev,
        [subId]: [...(prev[subId] ?? []), res.message],
      }));
      setReplyDrafts((prev) => ({ ...prev, [subId]: '' }));
    } catch {
      setError('Could not send your message.');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleUpload} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <FileUp className="w-4 h-4 text-blue-600" />
          Turn In Paper Work PDF — {sectionTitle}
        </div>
        <p className="text-[11px] text-slate-600">
          Upload a PDF scan or photo export of your handwritten work (up to 10 MB). Your teacher can read it and message feedback right here.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            id="student-pdf-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="text-xs file:mr-2 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:text-xs file:font-bold hover:file:bg-slate-700 cursor-pointer max-w-full"
          />
          {selectedFile && (
            <span className="text-[11px] font-mono text-slate-600">
              {selectedFile.name} ({formatBytes(selectedFile.size)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note about your work..."
            className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <FileUp className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Turn In PDF'}
          </button>
        </div>

        {error && <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">{error}</div>}
        {successMsg && <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">{successMsg}</div>}
      </form>

      <div className="space-y-3">
        <div className="text-xs font-bold text-slate-700">
          Your Turned-In PDFs for This Section ({submissions.length})
        </div>
        {loading ? (
          <div className="text-xs text-slate-500">Loading uploads...</div>
        ) : submissions.length === 0 ? (
          <div className="text-xs text-slate-500 bg-white border border-dashed border-slate-300 rounded-xl p-4 text-center">
            No PDFs turned in for this section yet.
          </div>
        ) : (
          submissions.map((sub) => {
            const msgs = messagesBySub[sub.id] ?? [];
            const isOpen = viewingId === sub.id && Boolean(blobUrl);
            return (
              <div key={sub.id} className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="truncate">{sub.originalFilename}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                      {formatBytes(sub.sizeBytes)} • Turned in {new Date(sub.createdAt).toLocaleString()}
                    </div>
                    {sub.studentNote && (
                      <div className="text-xs text-slate-700 mt-1 italic">“{sub.studentNote}”</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleViewToggle(sub)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-700 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      {isOpen ? 'Hide PDF' : 'View PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(sub)}
                      className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer"
                      title="Download PDF"
                    >
                      <Download className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenNewTab(sub)}
                      className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 cursor-pointer"
                      title="Open PDF in new tab"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(sub.id)}
                      className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                      title="Remove PDF"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {isOpen && blobUrl && (
                  <object
                    data={blobUrl}
                    type="application/pdf"
                    className="w-full h-[360px] rounded-lg border border-slate-200 bg-slate-100"
                    aria-label={sub.originalFilename}
                  >
                    <iframe
                      src={blobUrl}
                      title={sub.originalFilename}
                      className="w-full h-full rounded-lg"
                    />
                  </object>
                )}

                {/* Feedback Message Thread */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    Teacher Feedback ({msgs.length})
                  </div>
                  {msgs.length === 0 ? (
                    <div className="text-[11px] text-slate-500">No feedback messages yet.</div>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {msgs.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg px-2.5 py-1.5 text-xs border ${
                            m.senderRole === 'student'
                              ? 'bg-white border-slate-200 text-slate-800 ml-4'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-950 mr-4'
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase opacity-75">
                            {m.senderRole === 'student' ? 'You' : 'Teacher'} • {new Date(m.createdAt).toLocaleString()}
                          </div>
                          <div className="mt-0.5 whitespace-pre-wrap">{m.body}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[sub.id] ?? ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleReply(sub.id);
                      }}
                      placeholder="Reply to your teacher..."
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReply(sub.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-700 cursor-pointer shrink-0"
                    >
                      <Send className="w-3 h-3" />
                      Send
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
