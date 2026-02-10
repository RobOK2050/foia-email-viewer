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

let cachedIndex: EmailIndex[] | null = null;

function loadIndex(): EmailIndex[] {
  if (cachedIndex) return cachedIndex;
  const indexPath = path.join(process.cwd(), "data", "index.json");
  const data = fs.readFileSync(indexPath, "utf-8");
  cachedIndex = JSON.parse(data);
  return cachedIndex!;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q")?.toLowerCase() || "";
  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "50");

  const index = loadIndex();

  let results: EmailIndex[];

  if (!query) {
    // Return all emails sorted by date descending
    results = [...index].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  } else {
    // Search across from, to, cc, subject, body_preview
    results = index.filter((e) => {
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

      // Support multiple search terms (AND logic)
      const terms = query.split(/\s+/).filter(Boolean);
      return terms.every((term) => searchable.includes(term));
    });

    // Sort by date descending
    results.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  const total = results.length;
  const start = (page - 1) * pageSize;
  const paged = results.slice(start, start + pageSize);

  return NextResponse.json({
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
    results: paged,
  });
}
