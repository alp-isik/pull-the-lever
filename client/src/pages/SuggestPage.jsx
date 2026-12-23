import { MAX_SUGGESTION_LENGTH } from "../../../shared/limits.js";
import { pageTexts } from "../../../shared/pageTexts.js";
import { sendSuggestion } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import GoodQuestion from "../components/forms/GoodQuestion.jsx";
import TextForm from "../components/forms/TextForm.jsx";
import TextPage from "../components/layout/TextPage.jsx";

// Players send ideas in their own words. The admin reads them and may turn one into a dilemma.
export default function SuggestPage() {
  usePageTitle(pageTexts.suggest.title);

  return (
    <TextPage
      title="Suggest a dilemma"
      intro="Who's on the tracks? Describe your idea in a few words. If it fits the game, it may show up in a later version."
    >
      <TextForm
        draftKey="ideaDraft"
        label="Your idea"
        placeholder="A trolley is heading for five people. Pull the lever, and it hits…"
        maxLength={MAX_SUGGESTION_LENGTH}
        blankMessage="First, write your idea."
        thanks="Thanks! Your idea is on its way."
        onSend={sendSuggestion}
      />

      <GoodQuestion />
    </TextPage>
  );
}
