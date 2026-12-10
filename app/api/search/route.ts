import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

interface EmailIndex {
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

interface AddressIndex {
  addresses: Record<string, number[]>;
  groups: Record<string, number[]>;
}

let cachedIndex: EmailIndex[] | null = null;
let cachedAddressIndex: AddressIndex | null = null;

function loadIndex(): EmailIndex[] {
  if (cachedIndex) return cachedIndex;
  const indexPath = path.join(process.cwd(), "data", "index.json");
  const data = fs.readFileSync(indexPath, "utf-8");
  const parsed: EmailIndex[] = JSON.parse(data);
  parsed.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  cachedIndex = parsed;
  return cachedIndex;
}

function loadAddressIndex(): AddressIndex {
  if (cachedAddressIndex) return cachedAddressIndex;
  const addrPath = path.join(process.cwd(), "data", "address-index.json");
  const data = fs.readFileSync(addrPath, "utf-8");
  cachedAddressIndex = JSON.parse(data);
  return cachedAddressIndex!;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q")?.trim().toLowerCase() || "";
  const address = searchParams.get("address")?.trim().toLowerCase() || "";
  const group = searchParams.get("group")?.trim().toLowerCase() || "";

  const parsedPage = parseInt(searchParams.get("page") || "1", 10);
  const parsedPageSize = parseInt(searchParams.get("pageSize") || "50", 10);
  const pageSize = Number.isNaN(parsedPageSize)
    ? 50
    : Math.min(Math.max(parsedPageSize, 1), 200);
  const page = Number.isNaN(parsedPage) ? 1 : Math.max(parsedPage, 1);

  const index = loadIndex();
  let allowedIds: Set<number> | null = null;

  if (address || group) {
    const addrIndex = loadAddressIndex();
    if (address) {
      const ids = addrIndex.addresses[address];
      allowedIds = new Set(ids ?? []);
    } else if (group) {
      const ids = addrIndex.groups[group];
      allowedIds = new Set(ids ?? []);
    }
  }

  let results: EmailIndex[] = index;

  if (allowedIds !== null) {
    results = results.filter((e) => allowedIds!.has(e.id));
  }

  if (query) {
    const terms = query.split(/\s+/).filter(Boolean);
    results = results.filter((e) => {
      const searchable = [
        e.from,
        e.to,
        e.cc,
        e.subject,
        e.body_preview,
        ...e.attachment_names,
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => searchable.includes(term));
    });
  }

  const total = results.length;
  const totalPages = Math.ceil(total / pageSize);
  const safePage = totalPages > 0 ? Math.min(page, totalPages) : 1;
  const start = (safePage - 1) * pageSize;
  const paged = results.slice(start, start + pageSize);

  return NextResponse.json({
    total,
    page: safePage,
    pageSize,
    totalPages,
    results: paged,
  });
}
