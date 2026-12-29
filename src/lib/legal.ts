import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

export type LegalDocId = "privacy" | "rules" | "terms" | "consent";

export function legalDocHtml(id: LegalDocId): string {
  const md = fs.readFileSync(
    path.join(process.cwd(), "legal", `${id}.md`),
    "utf8"
  );
  return marked.parse(md, { async: false });
}