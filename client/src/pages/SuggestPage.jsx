import { MAX_SUGGESTION_LENGTH } from "../../../shared/limits.js";
import { sendSuggestion } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import GoodQuestion from "../components/forms/GoodQuestion.jsx";
import TextForm from "../components/forms/TextForm.jsx";

// Players send ideas in their own words. The admin reads them and may turn one into a dilemma.
export default function SuggestPage() {
  usePageTitle("Suggest a dilemma");

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-6 pt-6">
      <header className="flex flex-col gap-2">
        <h1 tabIndex={-1} className="outline-none text-4xl font-extrabold tracking-tight">
          Suggest a dilemma
        </h1>
        <p className="text-muted">
          Who is on the tracks? Describe your idea in a few words. If it fits the game, it may show
          up in a later version.
        </p>
      </header>

      <TextForm
        draftKey="ideaDraft"
        label="Your idea"
        placeholder="A trolley is heading for five people. Pull the lever, and it hits…"
        maxLength={MAX_SUGGESTION_LENGTH}
        blankMessage="Write your idea first."
        thanks="Thanks! Your idea is on its way."
        onSend={sendSuggestion}
      />

      <GoodQuestion />
    </section>
  );
}
