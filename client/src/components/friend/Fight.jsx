// One dilemma that two friends answered in a different way: whom each of them hit, and who has the other players behind
// them.
import { card } from "../../styles/classes.js";
import { describeSide, judgeFight } from "./friendTexts.js";
import HitPicture from "./HitPicture.jsx";

function Side({ options, position, isFriend }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <HitPicture option={options.find((option) => option.position === position)} />
      <p className="leading-snug font-semibold text-balance wrap-break-word">
        {describeSide(options, position, isFriend)}
      </p>
    </div>
  );
}

// fight: { dilemma, pick } from findFights. index: its place in the list.
export default function Fight({ fight: { dilemma, pick }, index }) {
  const { text, options } = dilemma;
  return (
    <li className={`${card} flex flex-col gap-4`}>
      <p className="wrap-break-word text-muted">{text}</p>
      <div className="grid grid-cols-2 gap-4 text-center max-[19rem]:grid-cols-1 sm:gap-8">
        <Side options={options} position={pick.pickedPosition} isFriend={false} />
        <Side options={options} position={1 - pick.pickedPosition} isFriend />
      </div>
      <p className="border-t-2 border-line pt-3 text-pretty">{judgeFight(pick, index)}</p>
    </li>
  );
}
