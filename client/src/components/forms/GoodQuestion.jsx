import { useId } from "react";
import { messageBox } from "../../styles/classes.js";

// The rules that every question of the game follows, in short.
const rules = [
  "A trolley needs something to hit: people, animals, things. Not an idea.",
  "It is clear at the first read. No backstory.",
  "It stings: your mom, your boss, somebody who begs.",
  "It is a fair fight: a job against a job, not a scientist against strangers.",
  "1 to 5 on each track. No coin flips, no maybe.",
];

const examples = [
  {
    title: "Good",
    text: '"Your dentist is on the main track. Your hairdresser is on the side track."',
    reason: "Two jobs, and you need them both.",
  },
  {
    title: "Bad",
    text: '"On one track, a box that may have a cat in it. On the other, ten years in prison."',
    reason: "Is there a cat? And how do you hit ten years?",
  },
];

// Under the form of the Suggest page: what makes a good question, with a good and a bad example.
export default function GoodQuestion() {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 text-sm">
      <h2 id={headingId} className="text-base font-semibold">
        What makes a good one
      </h2>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-pretty text-muted">
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <div className="grid gap-4 sm:grid-cols-2">
        {examples.map(({ title, text, reason }) => (
          <section key={title} className={`${messageBox} flex flex-col gap-1`}>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-pretty">{text}</p>
            <p className="text-pretty text-muted">{reason}</p>
          </section>
        ))}
      </div>
    </section>
  );
}
