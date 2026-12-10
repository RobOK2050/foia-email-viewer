"use client";

import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  Suspense,
} from "react";
import { useSearchParams } from "next/navigation";
import DirectorySidebar, {
  DirectoryData,
  DirectoryEntry,
} from "./components/DirectorySidebar";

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

const EXTERNAL_BANNER_RE =
  /^WARNING!\s*This email originated from outside of the Town of Bluffton's email system\. DO NOT click any links or open any attachments unless you recognize the sender and know the content is safe\.?\s*/i;

const EMAIL_IN_TEXT_RE =
  /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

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

function cleanPreview(preview: string): string {
  if (!preview) return "";
  return preview.replace(EXTERNAL_BANNER_RE, "").trim();
}

function ViewerContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const initialAddress = searchParams.get("address")?.toLowerCase() || "";
  const initialGroup = searchParams.get("group")?.toLowerCase() || "";

  const [query, setQuery] = useState(initialQ);
  const [searchInput, setSearchInput] = useState(initialQ);
  const [selectedAddress, setSelectedAddress] = useState(initialAddress);
  const [selectedGroup, setSelectedGroup] = useState(initialGroup);
  const [showDirectory, setShowDirectory] = useState(true);

  const [directory, setDirectory] = useState<DirectoryData | null>(null);
  const [loadingDirectory, setLoadingDirectory] = useState(true);

  const [results, setResults] = useState<EmailSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  const [selectedEmail, setSelectedEmail] = useState<EmailFull | null>(null);
  const [loadingEmail, setLoadingEmail] = useState(false);

  const searchReqRef = useRef(0);
  const emailReqRef = useRef(0);

  const directoryEntryByAddress = useMemo(() => {
    const map = new Map<string, DirectoryEntry>();
    if (!directory) return map;
    for (const sec of directory.sections) {
      for (const entry of sec.entries) {
        map.set(entry.address, entry);
      }
    }
    return map;
  }, [directory]);

  const groupLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    if (!directory) return map;
    for (const sec of directory.sections) {
      map.set(sec.key, sec.label);
    }
    return map;
  }, [directory]);

  const syncUrl = useCallback(
    (q: string, address: string, group: string) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (address) params.set("address", address);
      if (group) params.set("group", group);
      const qs = params.toString();
      const nextUrl = qs ? `?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", nextUrl);
    },
    []
  );

  const search = useCallback(
    async (q: string, p: number, address: string, group: string) => {
      const reqId = ++searchReqRef.current;
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(p),
          pageSize: "50",
        });
        if (q) params.set("q", q);
        if (address) params.set("address", address);
        if (group) params.set("group", group);

        const res = await fetch(`/api/search?${params.toString()}`);
        const data: SearchResponse = await res.json();
        if (reqId !== searchReqRef.current) return;
        setResults(data.results);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      } catch (err) {
        console.error("Search failed:", err);
      }
      if (reqId === searchReqRef.current) {
        setLoading(false);
      }
    },
    []
  );

  const loadEmail = async (id: number) => {
    const reqId = ++emailReqRef.current;
    setLoadingEmail(true);
    try {
      const res = await fetch(`/api/email/${id}`);
      const data: EmailFull = await res.json();
      if (reqId !== emailReqRef.current) return;
      setSelectedEmail(data);
    } catch (err) {
      console.error("Failed to load email:", err);
    }
    if (reqId === emailReqRef.current) {
      setLoadingEmail(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    fetch("/api/directory")
      .then((res) => res.json())
      .then((data: DirectoryData) => {
        if (!cancelled) setDirectory(data);
      })
      .catch((err) => console.error("Failed to load directory:", err))
      .finally(() => {
        if (!cancelled) setLoadingDirectory(false);
      });

    const reqId = ++searchReqRef.current;
    const params = new URLSearchParams({ page: "1", pageSize: "50" });
    if (initialQ) params.set("q", initialQ);
    if (initialAddress) params.set("address", initialAddress);
    if (initialGroup) params.set("group", initialGroup);

    fetch(`/api/search?${params.toString()}`)
      .then((res) => res.json())
      .then((data: SearchResponse) => {
        if (cancelled || reqId !== searchReqRef.current) return;
        setResults(data.results);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      })
      .catch((err) => console.error("Search failed:", err))
      .finally(() => {
        if (!cancelled && reqId === searchReqRef.current) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialQ, initialAddress, initialGroup]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setQuery(trimmed);
    setSelectedEmail(null);
    syncUrl(trimmed, selectedAddress, selectedGroup);
    search(trimmed, 1, selectedAddress, selectedGroup);
  };

  const handleSelectAddress = (address: string) => {
    const nextAddress = selectedAddress === address ? "" : address;
    setSelectedAddress(nextAddress);
    setSelectedGroup("");
    setSelectedEmail(null);
    syncUrl(query, nextAddress, "");
    search(query, 1, nextAddress, "");
  };

  const handleSelectGroup = (groupKey: string) => {
    const nextGroup = selectedGroup === groupKey ? "" : groupKey;
    setSelectedGroup(nextGroup);
    setSelectedAddress("");
    setSelectedEmail(null);
    syncUrl(query, "", nextGroup);
    search(query, 1, "", nextGroup);
  };

  const handleClearAll = () => {
    setSearchInput("");
    setQuery("");
    setSelectedAddress("");
    setSelectedGroup("");
    setSelectedEmail(null);
    syncUrl("", "", "");
    search("", 1, "", "");
  };

  const handlePageChange = (newPage: number) => {
    search(query, newPage, selectedAddress, selectedGroup);
    setSelectedEmail(null);
  };

  const renderClickableAddresses = (text: string) => {
    if (!text) return null;
    const parts = text.split(EMAIL_IN_TEXT_RE);
    return parts.map((part, idx) => {
      const lower = part.toLowerCase();
      if (directoryEntryByAddress.has(lower)) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => handleSelectAddress(lower)}
            className="text-blue-700 hover:underline font-medium"
            title={`Filter to all emails referencing ${lower}`}
          >
            {part}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const activeAddressEntry = selectedAddress
    ? directoryEntryByAddress.get(selectedAddress)
    : undefined;
  const activeGroupLabel = selectedGroup
    ? groupLabelByKey.get(selectedGroup) || selectedGroup
    : "";
  const hasAnyFilter = Boolean(query || selectedAddress || selectedGroup);

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowDirectory((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              showDirectory
                ? "bg-blue-50 border-blue-200 text-blue-700"
                : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
            }`}
          >
            {showDirectory ? "Hide Index" : "Address Index"}
            {directory ? ` (${directory.totalAddresses.toLocaleString()})` : ""}
          </button>

          <h1 className="text-lg font-bold text-gray-800 whitespace-nowrap">
            FOIA 20080
          </h1>

          <form onSubmit={handleSearch} className="flex-1 flex gap-2">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search emails... (e.g. budget, bluffton, parking)"
              className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
            />
            <button
              type="submit"
              className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Search
            </button>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 transition-colors whitespace-nowrap"
              >
                Clear all
              </button>
            )}
          </form>

          <span className="text-sm text-gray-500 whitespace-nowrap">
            {total.toLocaleString()} emails
          </span>
        </div>

        {/* Active Directory Filter Bar */}
        {(selectedAddress || selectedGroup) && (
          <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-2 flex-wrap text-xs">
            <span className="text-gray-500 font-medium">Filtered by:</span>
            {selectedAddress && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800">
                <span className="font-semibold">
                  {activeAddressEntry?.name
                    ? `${activeAddressEntry.name} (${selectedAddress})`
                    : selectedAddress}
                </span>
                {activeAddressEntry && (
                  <span className="text-blue-600">
                    · From {activeAddressEntry.from} · To/Cc{" "}
                    {activeAddressEntry.toCc} · Body {activeAddressEntry.body}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectAddress(selectedAddress)}
                  className="ml-1 text-blue-500 hover:text-blue-800 font-bold"
                  aria-label="Clear address filter"
                >
                  ✕
                </button>
              </span>
            )}
            {selectedGroup && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800">
                <span className="font-semibold">Group: {activeGroupLabel}</span>
                <button
                  type="button"
                  onClick={() => handleSelectGroup(selectedGroup)}
                  className="ml-1 text-blue-500 hover:text-blue-800 font-bold"
                  aria-label="Clear group filter"
                >
                  ✕
                </button>
              </span>
            )}
            <span className="text-gray-400">
              (matches headers &amp; full email bodies)
            </span>
          </div>
        )}
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Email Address Directory Sidebar */}
        {showDirectory && (
          <DirectorySidebar
            directory={directory}
            loading={loadingDirectory}
            selectedAddress={selectedAddress}
            selectedGroup={selectedGroup}
            onSelectAddress={handleSelectAddress}
            onSelectGroup={handleSelectGroup}
          />
        )}

        {/* Email list */}
        <div
          className={`${
            selectedEmail || loadingEmail ? "w-2/5 min-w-[300px]" : "flex-1"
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
              {results.map((email) => {
                const preview = cleanPreview(email.body_preview);
                return (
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
                    {preview && (
                      <div className="text-xs text-gray-400 mt-1 line-clamp-2">
                        {preview}
                      </div>
                    )}
                    {email.has_attachments && (
                      <div className="text-xs text-gray-400 truncate mt-1">
                        📎 {email.attachment_names.join(", ")}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 py-4 border-t border-gray-200 sticky bottom-0 bg-white">
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page <= 1}
                    className="px-3 py-1 text-sm rounded border border-gray-300 disabled:opacity-30 hover:bg-gray-100 text-gray-700"
                  >
                    Prev
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page >= totalPages}
                    className="px-3 py-1 text-sm rounded border border-gray-300 disabled:opacity-30 hover:bg-gray-100 text-gray-700"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Email detail */}
        {(selectedEmail || loadingEmail) && (
          <div className="flex-1 overflow-y-auto bg-white">
            {loadingEmail || !selectedEmail ? (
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
                    aria-label="Close email"
                  >
                    ✕
                  </button>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 mb-6 text-sm space-y-1">
                  <div>
                    <span className="font-semibold text-gray-500 inline-block w-12">
                      From
                    </span>
                    <span className="text-gray-900 break-words">
                      {renderClickableAddresses(selectedEmail.from)}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-500 inline-block w-12">
                      To
                    </span>
                    <span className="text-gray-900 break-words">
                      {renderClickableAddresses(selectedEmail.to)}
                    </span>
                  </div>
                  {selectedEmail.cc && (
                    <div>
                      <span className="font-semibold text-gray-500 inline-block w-12">
                        Cc
                      </span>
                      <span className="text-gray-900 break-words">
                        {renderClickableAddresses(selectedEmail.cc)}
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

                <div className="whitespace-pre-wrap text-sm text-gray-800 leading-relaxed break-words">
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

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center text-sm text-gray-500">
          Loading FOIA 20080 viewer...
        </div>
      }
    >
      <ViewerContent />
    </Suspense>
  );
}
