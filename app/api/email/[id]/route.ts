import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: idStr } = await params;
  const id = parseInt(idStr);

  if (isNaN(id) || id < 0) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  // Calculate which chunk this email is in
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

    // Also get metadata from index
    const indexPath = path.join(process.cwd(), "data", "index.json");
    const indexData = fs.readFileSync(indexPath, "utf-8");
    const index = JSON.parse(indexData);
    const meta = index.find((e: { id: number }) => e.id === id);

    return NextResponse.json({
      ...meta,
      body: email.body,
      attachments: email.attachments,
    });
  } catch {
    return NextResponse.json({ error: "Email not found" }, { status: 404 });
  }
}
