"use client";

import { useState, useMemo } from "react";

export interface DirectoryEntry {
  address: string;
  name: string;
  total: number;
  from: number;
  toCc: number;
  body: number;
}

export interface DirectorySection {
  key: string;
  label: string;
  addressCount: number;
  emailCount: number;
  entries: DirectoryEntry[];
}

export interface DirectoryData {
  totalAddresses: number;
  sections: DirectorySection[];
}

interface DirectorySidebarProps {
  directory: DirectoryData | null;
  loading: boolean;
  selectedAddress: string;
  selectedGroup: string;
  onSelectAddress: (address: string) => void;
  onSelectGroup: (groupKey: string) => void;
}

const DEFAULT_OPEN_SECTIONS = new Set([
  "montage",
  "ssp",
  "palmetto_bluff",
  "town_key",
  "external_key",
]);

const INITIAL_LIMIT: Record<string, number> = {
  montage: 20,
  ssp: 50,
  palmetto_bluff: 20,
  town_key: 20,
  external_key: 25,
  remaining: 30,
};

export default function DirectorySidebar({
  directory,
  loading,
  selectedAddress,
  selectedGroup,
  onSelectAddress,
  onSelectGroup,
}: DirectorySidebarProps) {
  const [filterText, setFilterText] = useState("");
  const [openSections, setOpenSections] = useState<Set<string>>(
    () => new Set(DEFAULT_OPEN_SECTIONS)
  );
  const [visibleLimits, setVisibleLimits] = useState<Record<string, number>>(
    () => ({ ...INITIAL_LIMIT })
  );

  const normalizedFilter = filterText.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!directory) return [];
    if (!normalizedFilter) return directory.sections;
    return directory.sections
      .map((section) => {
        const matches = section.entries.filter(
          (entry) =>
            entry.address.includes(normalizedFilter) ||
            entry.name.toLowerCase().includes(normalizedFilter)
        );
        return { ...section, entries: matches };
      })
      .filter((section) => section.entries.length > 0);
  }, [directory, normalizedFilter]);

  const toggleSection = (key: string) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const showMore = (key: string, total: number) => {
    setVisibleLimits((prev) => ({
      ...prev,
      [key]: Math.min((prev[key] ?? 30) + 100, total),
    }));
  };

  return (
    <aside className="w-80 shrink-0 border-r border-gray-200 bg-gray-50 flex flex-col overflow-hidden">
      <div className="p-3 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-600">
            Email Address Index
          </h2>
          {directory && (
            <span className="text-xs text-gray-400">
              {directory.totalAddresses.toLocaleString()} addresses
            </span>
          )}
        </div>
        <div className="relative">
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter addresses or names..."
            className="w-full px-3 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-gray-900"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
              aria-label="Clear address filter"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-gray-200">
        {loading ? (
          <div className="p-6 text-center text-xs text-gray-500">
            Loading directory...
          </div>
        ) : filteredSections.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-500">
            No matching email addresses
          </div>
        ) : (
          filteredSections.map((section) => {
            const isOpen = normalizedFilter
              ? true
              : openSections.has(section.key);
            const limit = normalizedFilter
              ? 150
              : (visibleLimits[section.key] ?? 30);
            const shown = section.entries.slice(0, limit);
            const hasMore = section.entries.length > shown.length;
            const isGroupSelected = selectedGroup === section.key;

            return (
              <div key={section.key} className="bg-white">
                <div className="flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-gray-100 transition-colors">
                  <button
                    type="button"
                    onClick={() => toggleSection(section.key)}
                    className="flex items-center gap-1.5 text-left min-w-0 flex-1"
                  >
                    <span className="text-[10px] text-gray-400 w-3 shrink-0">
                      {isOpen ? "▼" : "▶"}
                    </span>
                    <span className="text-xs font-semibold text-gray-800 truncate">
                      {section.label}
                    </span>
                    <span className="text-[11px] text-gray-400 shrink-0">
                      ({section.entries.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectGroup(section.key)}
                    title={`Filter to all ${section.emailCount.toLocaleString()} emails referencing ${section.label}`}
                    className={`ml-2 px-2 py-0.5 text-[11px] rounded font-medium shrink-0 transition-colors ${
                      isGroupSelected
                        ? "bg-blue-600 text-white"
                        : "bg-white border border-gray-200 text-gray-600 hover:border-blue-400 hover:text-blue-600"
                    }`}
                  >
                    {section.emailCount.toLocaleString()}
                  </button>
                </div>

                {isOpen && (
                  <div className="divide-y divide-gray-100">
                    {shown.map((entry) => {
                      const isSelected = selectedAddress === entry.address;
                      return (
                        <button
                          key={entry.address}
                          type="button"
                          onClick={() => onSelectAddress(entry.address)}
                          title={`${entry.address}\nFrom: ${entry.from} · To/Cc: ${entry.toCc} · In body: ${entry.body}`}
                          className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 hover:bg-blue-50 transition-colors ${
                            isSelected
                              ? "bg-blue-50 border-l-3 border-l-blue-600"
                              : ""
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            {entry.name ? (
                              <>
                                <div className="text-xs font-medium text-gray-900 truncate">
                                  {entry.name}
                                </div>
                                <div className="text-[11px] text-gray-500 truncate">
                                  {entry.address}
                                </div>
                              </>
                            ) : (
                              <div className="text-xs text-gray-800 truncate">
                                {entry.address}
                              </div>
                            )}
                          </div>
                          <span
                            className={`text-[11px] px-1.5 py-0.5 rounded-full font-mono shrink-0 ${
                              isSelected
                                ? "bg-blue-600 text-white"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {entry.total}
                          </span>
                        </button>
                      );
                    })}

                    {hasMore && (
                      <div className="px-3 py-2 flex items-center justify-between bg-gray-50/50">
                        <button
                          type="button"
                          onClick={() =>
                            showMore(section.key, section.entries.length)
                          }
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Show more ({section.entries.length - shown.length}{" "}
                          remaining)
                        </button>
                        {section.entries.length - shown.length <= 200 && (
                          <button
                            type="button"
                            onClick={() =>
                              setVisibleLimits((prev) => ({
                                ...prev,
                                [section.key]: section.entries.length,
                              }))
                            }
                            className="text-[11px] text-gray-500 hover:text-gray-700"
                          >
                            Show all
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
