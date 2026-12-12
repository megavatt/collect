import { legalDocHtml, type LegalDocId } from "@/lib/legal";

export default function LegalDocument({ doc }: { doc: LegalDocId }) {
  return (
    <div className="container">
      <div className="card legal-card">
        <div
          className="card-body p-4 legal-doc"
          dangerouslySetInnerHTML={{ __html: legalDocHtml(doc) }}
        />
      </div>
    </div>
  );
}