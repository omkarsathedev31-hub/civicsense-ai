import { Check } from 'lucide-react';

const STEPS = [['Reported', ['SUBMITTED', 'UNDER_REVIEW', 'REOPENED']], ['Assigned', ['ASSIGNED']], ['Repair started', ['IN_PROGRESS']], ['Repaired', ['RESOLVED']], ['Confirmed by you', []]];

/** The journey of a complaint, drawn as a road. */
export default function StatusTrack({ status, confirmed, lastLabel = 'Confirmed by you' }) {
  if (status === 'REJECTED') return null;
  const current = confirmed ? 4 : STEPS.findIndex(([, s]) => s.includes(status));
  return (
    <ol className="road isolate on-dark flex rounded-xl px-2 py-5 text-white sm:px-6" aria-label="Progress of this complaint">
      {STEPS.map(([label], i) => {
        const done = i <= current;
        return (
          <li key={label} className="relative flex min-w-0 flex-1 flex-col items-center gap-2 text-center" aria-current={i === current ? 'step' : undefined}>
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[13px] w-full ${done ? 'road-done' : 'road-todo'}`} />}
            <span className={`relative z-10 grid size-7 place-items-center rounded-full border-2 ${done ? 'border-marigold bg-marigold text-[#14231f]' : 'border-[#aab8b3] bg-[#2c3835]'}`}>{done && <Check size={15} strokeWidth={3} aria-hidden />}</span>
            <span className={`text-xs leading-tight ${i === current ? 'font-bold' : 'text-[#d5dedb]'}`}>{i === 4 ? lastLabel : label}<span className="sr-only">{done ? ', done' : ', not yet'}</span></span>
          </li>
        );
      })}
    </ol>
  );
}
