import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

interface EmailMeta {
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

let cachedMetaById: Map<number, EmailMeta> | null = null;

function getMetaById(id: number): EmailMeta | undefined {
  if (!cachedMetaById) {
    const indexPath = path.join(process.cwd(), "data", "index.json");
    const indexData = fs.readFileSync(indexPath, "utf-8");
    const index: EmailMeta[] = JSON.parse(indexData);
    cachedMetaById = new Map(index.map((e) => [e.id, e]));
  }
  return cachedMetaById.get(id);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idStr } = await params;
  const id = parseInt(idStr, 10);

  if (isNaN(id) || id < 0) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const chunkNum = Math.floor(id / 100);
  const chunkPath = path.join(
    process.cwd(),
    "public",
    "emails",
    `chunk_${String(chunkNum).padStart(3, "0")}.json`
  );

  try {
    const data = fs.readFileSync(chunkPath, "utf-8");
    const chunk = JSON.parse(data);
    const email = chunk[id];

    if (!email) {
      return NextResponse.json({ error: "Email not found" }, { status: 404 });
    }

    const meta = getMetaById(id);

    return NextResponse.json({
      ...meta,
      body: email.body,
      attachments: email.attachments,
    });
  } catch {
    return NextResponse.json({ error: "Email not found" }, { status: 404 });
  }
}
