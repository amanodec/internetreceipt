import { useEffect, useState } from "react";
import { Download, LockKeyhole } from "lucide-react";
import { characters, duration, privateJoke, type Period } from "./fixtures";
import {
  emptySelection,
  filename,
  maxNames,
  project,
  selectSite,
  type PrintStyle,
  type PublicPrint,
  type Ratio,
  type Selection,
} from "./projection";
import { dimensions, ratioLabel, renderPrint, styleLabel } from "./print";

type Disclosure = "numbers" | "highlights" | "choose";
type Preview = { key: string; url: string };
function usePreview(model: PublicPrint, style: PrintStyle, ratio: Ratio) {
  const key = JSON.stringify([model, style, ratio]);
  const [preview, setPreview] = useState<Preview>();
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    setPreview(undefined);
    setFailure(undefined);
    renderPrint(model, style, ratio).then(
      (blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setPreview({ key, url });
      },
      (error) => {
        if (alive)
          setFailure({
            key,
            message:
              error instanceof Error
                ? error.message
                : "Could not render the PNG.",
          });
      },
    );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // The serialized public projection is the render identity.
  }, [key, attempt]);
  return {
    preview: preview?.key === key ? preview : undefined,
    failure: failure?.key === key ? failure.message : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}
function Choices<T extends string>({
  label,
  values,
  selected,
  onChange,
  disabled,
}: {
  label: string;
  values: readonly { value: T; label: string; detail?: string }[];
  selected: T;
  onChange: (value: T) => void;
  disabled?: (value: T) => boolean;
}) {
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      <div className="choice-list">
        {values.map((item) => (
          <label key={item.value} className="choice">
            <input
              type="radio"
              name={label}
              checked={selected === item.value}
              onChange={() => onChange(item.value)}
              disabled={disabled?.(item.value)}
            />
            <span>
              {item.label}
              {item.detail && <small>{item.detail}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
const styleChoices = (Object.keys(styleLabel) as PrintStyle[]).map((value) => ({
  value,
  label: styleLabel[value],
}));
const ratioChoices = (Object.keys(ratioLabel) as Ratio[]).map((value) => ({
  value,
  label: ratioLabel[value],
  detail: value === "story" ? "9:16" : value === "portrait" ? "4:5" : "1:1",
}));

export function ShareEditor({
  period,
  personality,
  voice,
  siteHumor,
}: {
  period: Period;
  personality: boolean;
  voice: boolean;
  siteHumor: boolean;
}) {
  const [selection, setSelection] = useState<Selection>(() => ({
    ...emptySelection(),
    mode: personality ? "personality" : "receipt",
    personality: period.character,
  }));
  const [disclosure, setDisclosure] = useState<Disclosure>("numbers");
  const [style, setStyle] = useState<PrintStyle>("original");
  const [ratio, setRatio] = useState<Ratio>("portrait");
  const [zoom, setZoom] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const model = project(period, selection, ratio, voice, siteHumor);
  const { preview, failure, retry } = usePreview(model, style, ratio);
  const shortlist = period.sites.slice(0, 3);
  const selectedCount = model.mode === "receipt" ? model.rows.length : 0;
  const canJoke = voice && siteHumor && selection.names.includes("youtube.com");
  const setMode = (mode: Selection["mode"]) => {
    setSelection({ ...emptySelection(), mode, personality: period.character });
    setDisclosure("numbers");
    setAnnouncement("");
  };
  const chooseDisclosure = (next: Disclosure) => {
    setDisclosure(next);
    setSelection((s) => ({ ...s, names: [], joke: false }));
    setAnnouncement("");
  };
  const clear = () => setSelection((s) => ({ ...s, names: [], joke: false }));
  const save = () => {
    if (!preview) return;
    const link = document.createElement("a");
    link.href = preview.url;
    link.download = filename(model);
    link.click();
    setAnnouncement("Download requested");
  };
  return (
    <section className="share-editor">
      <div className="editor-controls">
        <h1>Make it yours.</h1>
        <fieldset className="segmented mode-select">
          <legend className="sr-only">Print content</legend>
          {(["receipt", "personality"] as const).map((mode) => (
            <label key={mode}>
              <input
                type="radio"
                name="print-mode"
                checked={selection.mode === mode}
                onChange={() => setMode(mode)}
              />
              <span>{mode === "receipt" ? "Receipt" : "Personality only"}</span>
            </label>
          ))}
        </fieldset>
        {model.mode === "receipt" ? (
          <>
            <fieldset className="disclosure">
              <legend>Website names</legend>
              {(
                [
                  { value: "numbers", label: "Numbers only" },
                  { value: "highlights", label: "Highlights" },
                  { value: "choose", label: "Choose websites" },
                ] as const
              ).map((item) => (
                <label className="choice" key={item.value}>
                  <input
                    type="radio"
                    name="disclosure"
                    checked={disclosure === item.value}
                    onChange={() => chooseDisclosure(item.value)}
                  />
                  {item.label}
                </label>
              ))}
              <p className="quiet small">
                {selectedCount} website{selectedCount === 1 ? "" : "s"} visible.{" "}
                {model.hiddenMinutes > 0
                  ? `${duration(model.hiddenMinutes)} hidden.`
                  : "All selected sites shown."}
              </p>
              {disclosure === "highlights" && (
                <div className="name-options">
                  <p>Review the exact names before including them.</p>
                  <ul>
                    {shortlist.map((site) => (
                      <li key={site.key}>
                        <bdi>{site.key}</bdi>
                      </li>
                    ))}
                  </ul>
                  <button
                    className="button secondary"
                    disabled={selection.names.length === shortlist.length}
                    onClick={() =>
                      setSelection((s) => ({
                        ...s,
                        names: shortlist.map((site) => site.key),
                        joke: false,
                      }))
                    }
                  >
                    {selection.names.length === shortlist.length
                      ? "3 highlights approved"
                      : "Include these 3 sites"}
                  </button>
                </div>
              )}
              {disclosure === "choose" && (
                <div className="name-options">
                  <p>Choose up to {maxNames(ratio)} names.</p>
                  <div className="site-options">
                    {period.sites.map((site) => (
                      <label className="choice" key={site.key}>
                        <input
                          type="checkbox"
                          checked={selection.names.includes(site.key)}
                          disabled={
                            !selection.names.includes(site.key) &&
                            selection.names.length >= maxNames(ratio)
                          }
                          onChange={(e) =>
                            setSelection((s) =>
                              selectSite(s, site.key, e.target.checked),
                            )
                          }
                        />
                        <bdi>{site.key}</bdi>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {selectedCount > 0 && (
                <button className="text-btn" onClick={clear}>
                  Hide all
                </button>
              )}
            </fieldset>
            <fieldset className="choices">
              <legend>Optional details</legend>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={selection.character}
                  onChange={(e) =>
                    setSelection((s) => ({ ...s, character: e.target.checked }))
                  }
                />
                Personality illustration
              </label>
              {voice && (
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={selection.observation}
                    onChange={(e) =>
                      setSelection((s) => ({
                        ...s,
                        observation: e.target.checked,
                      }))
                    }
                  />
                  Playful observation
                </label>
              )}
              {canJoke && (
                <label className="choice joke-option">
                  <input
                    type="checkbox"
                    checked={selection.joke}
                    onChange={(e) =>
                      setSelection((s) => ({ ...s, joke: e.target.checked }))
                    }
                  />
                  <span>
                    Include this site joke<small>{privateJoke}</small>
                  </span>
                </label>
              )}
            </fieldset>
          </>
        ) : (
          <p className="editor-note">
            <LockKeyhole size={18} /> Only the illustration, title, fixed
            caption and wordmark print. The title may suggest a browsing habit.
          </p>
        )}
        <Choices
          label="Style"
          values={styleChoices}
          selected={style}
          onChange={setStyle}
        />
        <Choices
          label="Size"
          values={ratioChoices}
          selected={ratio}
          onChange={setRatio}
          disabled={(value) => selection.names.length > maxNames(value)}
        />
        {selectedCount > 4 && (
          <p className="quiet small">
            Hide at least {selectedCount - 4} website
            {selectedCount - 4 === 1 ? "" : "s"} to use Square.
          </p>
        )}
        <button
          className="button primary save-btn"
          onClick={save}
          disabled={!preview}
        >
          <Download size={19} />
          {model.mode === "personality"
            ? "Save personality PNG"
            : selectedCount
              ? `Save PNG with ${selectedCount} website${selectedCount === 1 ? "" : "s"}`
              : "Save PNG · Numbers only"}
        </button>
        <p className="quiet small" aria-live="polite">
          {announcement || "Saves a local fictional sample file."}
        </p>
      </div>
      <div className="preview-region">
        <div className="preview-toolbar">
          <span>Preview only · {dimensions[ratio].join(" × ")} px</span>
          <button className="text-btn" onClick={() => setZoom((v) => !v)}>
            {zoom ? "Fit preview" : "Zoom preview"}
          </button>
        </div>
        <div className={`preview-stage ${zoom ? "zoomed" : ""} ratio-${ratio}`}>
          {preview ? (
            <img
              className="print-preview"
              src={preview.url}
              alt={
                model.mode === "personality"
                  ? `Fictional print of ${characters[model.character].title}`
                  : "Fictional receipt print. Text equivalent below."
              }
            />
          ) : (
            <div
              className="preview-placeholder"
              role={failure ? "alert" : "status"}
            >
              {failure ? (
                <>
                  <p>{failure}</p>
                  <button className="button secondary" onClick={retry}>
                    Retry
                  </button>
                </>
              ) : (
                "Rendering fictional print…"
              )}
            </div>
          )}
        </div>
        <p className="preview-cutoff quiet">
          {model.mode === "receipt"
            ? period.coverage
            : "Fictional personality sample"}
        </p>
        {preview && (
          <details className="preview-equivalent">
            <summary>Printable content as text</summary>
            <PrintEquivalent model={model} />
          </details>
        )}
      </div>
    </section>
  );
}
function PrintEquivalent({ model }: { model: PublicPrint }) {
  const character = model.character ? characters[model.character] : undefined;
  return (
    <div className="print-equivalent">
      <p>InternetReceipt</p>
      {model.mode === "receipt" ? (
        <>
          <p>{model.printDate}</p>
          <p>Estimated browsing time {duration(model.total)}</p>
          {model.rows.length > 0 && (
            <ul>
              {model.rows.map((row) => (
                <li key={row.key}>
                  {row.key} {duration(row.minutes)}
                </li>
              ))}
              {model.hiddenMinutes > 0 && (
                <li>Other sites {duration(model.hiddenMinutes)}</li>
              )}
            </ul>
          )}
          <p>
            {model.opens} tabs opened · {model.siteCount} sites visited
          </p>
          {model.rows.length === 0 && (
            <p>
              {model.visits} site visits · Longest stretch{" "}
              {duration(model.longest)}
            </p>
          )}
          {character && (
            <p>
              {character.title} — {character.alt}
            </p>
          )}
          {model.observation && <p>{model.observation}</p>}
          {model.joke && <p>{model.joke}</p>}
          <p>
            {model.hiddenMinutes
              ? "Totals include hidden sites"
              : "All selected sites shown"}
          </p>
        </>
      ) : (
        character && (
          <>
            <p>{character.title}</p>
            <p>{character.alt}</p>
            <p>{character.caption}</p>
          </>
        )
      )}
      <p>Fictional sample</p>
    </div>
  );
}
