import { useState } from "react";
import { useLocation } from "react-router";
import { MAX_REPORT_LENGTH } from "../../../shared/limits.js";
import { pageTexts } from "../../../shared/pageTexts.js";
import { sendReport } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import TextForm from "../components/forms/TextForm.jsx";
import TextPage from "../components/layout/TextPage.jsx";
import { collectReportFacts, describeReportFacts } from "../components/report/reportFacts.js";

// Players tell what is broken. Some facts that help to find the problem go with the text, and the
// page shows each one before the player sends it.
export default function ReportPage() {
  const location = useLocation();
  // Read once, so what the player sees is what the page sends, also after a resize.
  const [facts] = useState(() => collectReportFacts(location.state?.from));

  usePageTitle(pageTexts.report.title);

  return (
    <TextPage
      title="Report a problem"
      intro="What went wrong, and what were you doing just before?"
    >
      <TextForm
        draftKey="reportDraft"
        label="The problem"
        placeholder="I pulled the lever, and the trolley…"
        maxLength={MAX_REPORT_LENGTH}
        blankMessage="First, write what went wrong."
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
    </TextPage>
  );
}
