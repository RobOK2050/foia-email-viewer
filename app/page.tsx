"use client";

import { useState, useEffect, useCallback } from "react";

interface EmailSummary {
  id: number;
  from: string;
  to: string;
  cc: string;
  subject: string;
  date: string;
  has_attachments: boolean;
  attachment_names: string[];
  body_preview: string;
}

interface EmailFull extends EmailSummary {
  body: string;
  attachments: { name: string; size: number }[];
}

interface SearchResponse {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  results: EmailSummary[];
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractName(emailAddr: string): string {
  const match = emailAddr.match(/^"?([^"<]+)"?\s*</);
  if (match) return match[1].trim();
  return emailAddr.split("@")[0];
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<EmailSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<EmailFull | null>(null);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [searchInput, setSearchInput] = useState("");

  const search = useCallback(async (q: string, p: number) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(q)}&page=${p}&pageSize=50`
      );
      const data: SearchResponse = await res.json();
      setResults(data.results);
      setTotal(data.total);
      setPage(data.page);
      setTotalPages(data.totalPages);
    } catch (err) {
      console.error("Search failed:", err);
    }
    setLoading(false);
  }, []);

  const loadEmail = async (id: number) => {
    setLoadingEmail(true);
    try {
      const res = await fetch(`/api/email/${id}`);
      const data: EmailFull = await res.json();
      setSelectedEmail(data);
    } catch (err) {
      console.error("Failed to load email:", err);
    }
    setLoadingEmail(false);
  };

  useEffect(() => {
    search("", 1);
  }, [search]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(searchInput);
    setSelectedEmail(null);
    search(searchInput, 1);
  };

  const handlePageChange = (newPage: number) => {
    search(query, newPage);
    setSelectedEmail(null);
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-gray-800 whitespace-nowrap">
            FOIA 20080
          </h1>
          <form onSubmit={handleSearch} className="flex-1 flex gap-2">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search emails... (e.g. budget, bluffton, parking)"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              type="submit"
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Search
            </button>
            {query && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setQuery("");
                  search("", 1);
                  setSelectedEmail(null);
                }}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                Clear
              </button>
            )}
          </form>
          <span className="text-sm text-gray-500 whitespace-nowrap">
            {total.toLocaleString()} emails
          </span>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Email list */}
        <div
          className={`${
            selectedEmail ? "w-2/5" : "w-full max-w-4xl mx-auto"
          } border-r border-gray-200 overflow-y-auto bg-white transition-all`}
        >
          {loading ? (
            <div className="p-8 text-center text-gray-500">Searching...</div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No emails found
            </div>
          ) : (
            <>
              {results.map((email) => (
                <div
                  key={email.id}
                  onClick={() => loadEmail(email.id)}
                  className={`px-4 py-3 border-b border-gray-100 cursor-pointer hover:bg-blue-50 transition-colors ${
                    selectedEmail?.id === email.id
                      ? "bg-blue-50 border-l-4 border-l-blue-500"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm text-gray-900 truncate">
                      {extractName(email.from)}
                    </span>
                    <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                      {formatDate(email.date)}
                    </span>
                  </div>
                  <div className="text-sm text-gray-800 truncate font-medium">
                    {email.subject || "(no subject)"}
                  </div>
                  <div className="text-xs text-gray-500 truncate mt-1">
                    To: {email.to}
                  </div>
                  <div className="text-xs text-gray-400 truncate mt-1 line-clamp-2">
                    {email.body_preview}
                  </div>
                  {email.has_attachments && (
                    <div className="text-xs text-gray-400 mt-1">
                      📎 {email.attachment_names.join(", ")}
                    </div>
                  )}
                </div>
              ))}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 py-4 border-t border-gray-200 sticky bottom-0 bg-white">
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page <= 1}
                    className="px-3 py-1 text-sm rounded border border-gray-300 disabled:opacity-30 hover:bg-gray-100"
                  >
                    Prev
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page >= totalPages}
                    className="px-3 py-1 text-sm rounded border border-gray-300 disabled:opacity-30 hover:bg-gray-100"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Email detail */}
        {selectedEmail && (
          <div className="flex-1 overflow-y-auto bg-white">
            {loadingEmail ? (
              <div className="p-8 text-center text-gray-500">Loading...</div>
            ) : (
              <div className="p-6 max-w-4xl">
                <div className="flex items-start justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900">
                    {selectedEmail.subject || "(no subject)"}
                  </h2>
                  <button
                    onClick={() => setSelectedEmail(null)}
                    className="text-gray-400 hover:text-gray-600 text-xl ml-4 shrink-0"
                  >
                    ✕
                  </button>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 mb-6 text-sm space-y-1">
                  <div>
                    <span className="font-semibold text-gray-500 inline-block w-12">
                      From
                    </span>
                    <span className="text-gray-900">{selectedEmail.from}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-500 inline-block w-12">
                      To
                    </span>
                    <span className="text-gray-900">{selectedEmail.to}</span>
                  </div>
                  {selectedEmail.cc && (
                    <div>
                      <span className="font-semibold text-gray-500 inline-block w-12">
                        Cc
                      </span>
                      <span className="text-gray-900">
                        {selectedEmail.cc}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="font-semibold text-gray-500 inline-block w-12">
                      Date
                    </span>
                    <span className="text-gray-900">
                      {formatDate(selectedEmail.date)}
                    </span>
                  </div>
                  {selectedEmail.attachments &&
                    selectedEmail.attachments.length > 0 && (
                      <div className="pt-2 border-t border-gray-200 mt-2">
                        <span className="font-semibold text-gray-500">
                          Attachments
                        </span>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {selectedEmail.attachments.map((att, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 rounded text-xs text-gray-700"
                            >
                              📎 {att.name}
                              <span className="text-gray-400">
                                ({formatSize(att.size)})
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                <div className="whitespace-pre-wrap text-sm text-gray-800 leading-relaxed">
                  {selectedEmail.body || "(empty body)"}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
