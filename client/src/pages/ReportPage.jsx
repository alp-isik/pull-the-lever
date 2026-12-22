import { useState } from "react";
import { useLocation } from "react-router";
import { MAX_REPORT_LENGTH } from "../../../shared/limits.js";
import { sendReport } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import TextForm from "../components/forms/TextForm.jsx";
import { collectReportFacts, describeReportFacts } from "../components/report/reportFacts.js";

// Players tell what is broken. Some facts that help to find the problem go with the text, and the
// page shows each one before the player sends it.
export default function ReportPage() {
  const location = useLocation();
  // Read once, so what the player sees is what the page sends, also after a resize.
  const [facts] = useState(() => collectReportFacts(location.state?.from));

  usePageTitle("Report a problem");

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-6 pt-6">
      <header className="flex flex-col gap-2">
        <h1 tabIndex={-1} className="outline-none text-4xl font-extrabold tracking-tight">
          Something broken?
        </h1>
        <p className="text-muted">What went wrong, and what did you do just before it?</p>
      </header>

      <TextForm
        draftKey="reportDraft"
        label="The problem"
        placeholder="I pulled the lever, and the trolley…"
        maxLength={MAX_REPORT_LENGTH}
        blankMessage="Write what went wrong first."
        thanks="Thanks! Your report is on its way."
        onSend={(text) => sendReport(text, facts)}
      >
        <div className="flex flex-col gap-1 text-sm text-muted">
          <p>This goes with your text, as it was when you opened this page:</p>
          <ul className="list-disc pl-5">
            {describeReportFacts(facts).map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <p>No name, no email and no IP address.</p>
        </div>
      </TextForm>
    </section>
  );
}
