import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

let cachedDirectory: string | null = null;

function loadDirectoryRaw(): string {
  if (cachedDirectory) return cachedDirectory;
  const dirPath = path.join(process.cwd(), "data", "directory.json");
  cachedDirectory = fs.readFileSync(dirPath, "utf-8");
  return cachedDirectory;
}

export async function GET() {
  const raw = loadDirectoryRaw();
  return new NextResponse(raw, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
