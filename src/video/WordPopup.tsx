import type { CaptionToken } from "./types.ts";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { CardActions } from "../ui/CardActions.tsx";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { PosBadge } from "../ui/PosBadge.tsx";
import { SpeakButton } from "../speech/SpeakButton.tsx";

type Props = {
  token: CaptionToken;
  onClose?: () => void;
};

export function WordPopup({ token, onClose }: Props) {
  const vocab = useVocab();
  const v = token.vocab_id
    ? (vocab.find((x) => x.id === token.vocab_id) ?? null)
    : null;
  const { entry } = useEnrichmentEntry(v?.id);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 sm:bottom-4">
      <div
        onClick={onClose}
        className="pointer-events-auto w-full max-w-md cursor-pointer space-y-3 rounded-lg border border-border bg-surface/95 p-4 shadow-md backdrop-blur">
        <div>
          <div className="flex items-center gap-3">
            <div className="zh text-5xl text-text">{token.text}</div>
            <SpeakButton text={token.text} size="md" />
          </div>
          {v ? (
            <>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-base text-text-muted">
                  {v.pinyin}
                </span>
                {v.pos ? <PosBadge pos={v.pos} /> : null}
              </div>
              <div className="mt-0.5 text-xs text-text-dim">
                HSK {v.hsk_level}
                {v.section ? ` · ${v.section}` : ""}
              </div>
            </>
          ) : token.cedict ? (
            <>
              <div className="mt-1 font-display text-base text-text-muted">
                {token.cedict.pinyin}
              </div>
              <div className="mt-0.5 text-xs text-text-dim">CEDICT</div>
            </>
          ) : (
            <div className="mt-1 text-xs text-text-dim">No dictionary entry</div>
          )}
        </div>
        {v && (
          <ul className="list-disc space-y-0.5 pl-5 text-sm text-text">
            {v.english.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        {!v && token.cedict && (
          <ul className="list-disc space-y-0.5 pl-5 text-sm text-text">
            {token.cedict.english.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        {v && <CardActions id={v.id} />}
        {v && (
          <BreakdownWithDrillDown
            word={v.simplified}
            breakdown={entry?.breakdown ?? null}
          />
        )}
      </div>
    </div>
  );
}
