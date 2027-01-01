// The sign next to the verdict with its three numbers: how often the player agreed with everyone else.
import { numbersSign } from "../../styles/classes.js";
import { countWord } from "../words.js";

function StatRow({ value, label, hint }) {
  return (
    <li className="flex items-center gap-3 border-t-2 border-line py-2 last:pb-0">
      <span className="min-w-11 text-4xl font-extrabold tabular-nums">{value}</span>
      <span className="leading-snug">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
    </li>
  );
}

// summary: from the server.
export default function AgreementNumbers({ summary }) {
  const { answered, counts, mainstreamPercent, hotTakePercent } = summary;
  return (
    <div className={`${numbersSign} max-md:order-2 max-md:mt-6 md:mt-4 md:self-stretch`}>
      <p className="pb-2 text-sm text-muted">
        Your {countWord(answered, "answer", "answers")}, compared
      </p>
      <ul>
        <StatRow
          value={counts.mainstream}
          label="Mainstream"
          hint={`${mainstreamPercent}% or more agreed with you`}
        />
        <StatRow value={counts.closeCall} label="Close calls" hint="People were split" />
        <StatRow
          value={counts.hotTake}
          label="Hot takes"
          hint={`${hotTakePercent}% or fewer agreed with you`}
        />
      </ul>
    </div>
  );
}
