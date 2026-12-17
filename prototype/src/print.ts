import { characters, duration } from "./fixtures";
import type { PrintStyle, PublicPrint, Ratio } from "./projection";

export const dimensions = {
  story: [1080, 1920],
  portrait: [1080, 1350],
  square: [1080, 1080],
} as const;
const palettes = {
  original: {
    stock: "#F7F5ED",
    ink: "#171717",
    rule: "#171717",
    accent: "#DDF568",
  },
  midnight: {
    stock: "#171717",
    ink: "#F7F5ED",
    rule: "#F7F5ED",
    accent: "#DDF568",
  },
  terminal: {
    stock: "#0E1B14",
    ink: "#AEF6B8",
    rule: "#82BD93",
    accent: "#AEF6B8",
  },
};
export const styleLabel = {
  original: "Original",
  midnight: "Midnight",
  terminal: "Terminal",
};
export const ratioLabel = {
  story: "Story",
  portrait: "Portrait",
  square: "Square",
};
const artPath = (character: string, style: PrintStyle) =>
  `assets/${character}-${style}.png`;

export function receiptFooterLayout(bottom: number, lineCount: number) {
  const ruleY = bottom - 96;
  const supportingBaselines = Array.from(
    { length: lineCount },
    (_, index) => ruleY - 32 - (lineCount - 1 - index) * 46,
  );
  return {
    supportingBaselines,
    artEnd: lineCount ? supportingBaselines[0] - 36 : ruleY - 18,
    ruleY,
    noteY: bottom - 52,
    sampleY: bottom,
  };
}

export async function renderPrint(
  model: PublicPrint,
  style: PrintStyle,
  ratio: Ratio,
): Promise<Blob> {
  const fonts = await Promise.all([
    document.fonts.load('400 36px "Geist Mono"'),
    document.fonts.load('600 104px "Geist Mono"'),
    document.fonts.load('600 52px "Geist"'),
  ]);
  if (fonts.some((loaded) => !loaded.length))
    throw Error("Local fonts could not be loaded.");
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = dimensions[ratio];
  const ctx = canvas.getContext("2d", { alpha: false, colorSpace: "srgb" });
  if (!ctx) throw Error("Print canvas is unavailable.");
  const { stock, ink, rule, accent } = palettes[style];
  const w = canvas.width,
    h = canvas.height;
  const top = ratio === "story" ? 250 : 72;
  const bottom = ratio === "story" ? 1600 : h - 72;
  ctx.fillStyle = stock;
  ctx.fillRect(0, 0, w, h);
  if (style !== "terminal") {
    // The original paper and reverse stock carry a narrow cut edge.
    ctx.fillStyle = style === "original" ? "#E8E5DC" : "#292927";
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, 12);
      ctx.lineTo(x + 24, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 12, h - 12);
      ctx.lineTo(x + 24, h);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.textBaseline = "alphabetic";
  const text = (
    value: string,
    x: number,
    y: number,
    size = 36,
    weight = 400,
    align: CanvasTextAlign = "left",
    color = ink,
    family = "Geist Mono",
  ) => {
    ctx.font = `${weight} ${size}px "${family}"`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  };
  const center = (
    value: string,
    y: number,
    size = 36,
    weight = 400,
    color = ink,
  ) => text(value, w / 2, y, size, weight, "center", color);
  const ruleAt = (y: number) => {
    ctx.strokeStyle = rule;
    ctx.lineWidth = 3;
    ctx.setLineDash(style === "midnight" ? [] : [12, 9]);
    ctx.beginPath();
    ctx.moveTo(72, y);
    ctx.lineTo(w - 72, y);
    ctx.stroke();
    if (style === "midnight") {
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(72, y + 7);
      ctx.lineTo(w - 72, y + 7);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };
  const wordmark = (y: number) =>
    text(
      "InternetReceipt",
      w / 2,
      y,
      49,
      600,
      "center",
      ink,
      style === "terminal" ? "Geist Mono" : "Geist",
    );
  const row = (label: string, value: string, y: number) => {
    ctx.font = '400 36px "Geist Mono"';
    const maxWidth = 936 - ctx.measureText(value).width - 30;
    let key = label;
    if (ctx.measureText(key).width > maxWidth) {
      let left = Math.ceil((key.length - 1) / 2),
        right = left;
      while (
        left > 0 &&
        ctx.measureText(key.slice(0, left) + "…" + key.slice(right)).width >
          maxWidth
      ) {
        if (left > key.length - right) left--;
        else right++;
      }
      key = key.slice(0, left) + "…" + key.slice(right);
    }
    text(key, 72, y);
    text(value, w - 72, y, 36, 500, "right");
    return key;
  };
  const drawArt = async (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    const img = new Image();
    img.src = artPath(id, style);
    await img.decode();
    const scale = Math.min(width / img.width, height / img.height);
    const aw = img.width * scale,
      ah = img.height * scale;
    ctx.drawImage(img, x + (width - aw) / 2, y + (height - ah) / 2, aw, ah);
  };

  if (model.mode === "personality") {
    const character = characters[model.character];
    wordmark(top + 57);
    ruleAt(top + 85);
    const artworkTop = top + 115,
      titleY = bottom - 135;
    await drawArt(character.id, 105, artworkTop, 870, titleY - artworkTop - 70);
    center(character.title, titleY, 58, 600);
    center(character.caption, titleY + 58, 32);
    ruleAt(bottom - 42);
    center("FICTIONAL SAMPLE", bottom, 30, 500);
  } else {
    const compact = ratio === "square";
    wordmark(top + (compact ? 42 : 47));
    center(model.printDate, top + (compact ? 87 : 96), 34, 500);
    const label =
      style === "terminal" ? "[ EST. BROWSING TIME ]" : "EST. BROWSING TIME";
    ctx.font = '500 32px "Geist Mono"';
    const labelWidth = ctx.measureText(label).width + 32;
    ctx.fillStyle = accent;
    const labelTop = top + (compact ? 108 : 120);
    ctx.fillRect((w - labelWidth) / 2, labelTop, labelWidth, 43);
    center(label, labelTop + 32, 32, 500, "#171717");
    center(duration(model.total), top + (compact ? 257 : 272), 104, 600);
    ruleAt(top + (compact ? 278 : 296));
    let y = top + (compact ? 325 : 350);
    const names = new Set<string>();
    if (model.rows.length) {
      for (const item of model.rows) {
        const key = row(item.key, duration(item.minutes), y);
        if (names.has(key))
          throw Error(
            "Two website names look the same. Hide one and try again.",
          );
        names.add(key);
        y += 48;
      }
      if (model.hiddenMinutes) {
        row("Other sites", duration(model.hiddenMinutes), y);
        y += 48;
      }
      ruleAt(y - 22);
      y += 27;
      text(`${model.opens} tabs opened`, 72, y, 32, 500);
      text(`${model.siteCount} sites`, w - 72, y, 32, 500, "right");
      y += compact ? 24 : 45;
    } else {
      row("Tabs opened", String(model.opens), y);
      y += 48;
      row("Sites visited", String(model.siteCount), y);
      y += 48;
      row("Site visits", String(model.visits), y);
      y += 48;
      row("Longest stretch", duration(model.longest), y);
      y += 48;
      ruleAt(y - 22);
      y += 18;
    }
    const supportingLines = [model.observation, model.joke].filter(
      (line): line is string => Boolean(line),
    );
    const { artEnd, supportingBaselines, ruleY, noteY, sampleY } =
      receiptFooterLayout(bottom, supportingLines.length);
    if (model.character && artEnd > y + 52) {
      const character = characters[model.character];
      const available = artEnd - y;
      if (available >= 310) {
        await drawArt(character.id, 155, y, 770, available - 72);
        center(character.title, artEnd - 10, 44, 600);
      } else {
        const artWidth = Math.min(320, available * 1.5);
        ctx.font = '600 39px "Geist Mono"';
        const titleWidth = ctx.measureText(character.title).width;
        const left = (w - artWidth - 20 - titleWidth) / 2;
        await drawArt(character.id, left, y, artWidth, available);
        text(
          character.title,
          left + artWidth + 20,
          y + available / 2 + 12,
          39,
          600,
        );
      }
    } else if (model.character) {
      center(characters[model.character].title, artEnd - 4, 39, 600);
    }
    supportingLines.forEach((line, i) => {
      ctx.font = '400 32px "Geist Mono"';
      if (ctx.measureText(line).width > 936)
        throw Error("Observation is too long for this format.");
      center(line, supportingBaselines[i], 32);
    });
    ruleAt(ruleY);
    center(
      model.hiddenMinutes
        ? "Totals include hidden sites"
        : "All selected sites shown",
      noteY,
      30,
    );
    center("FICTIONAL SAMPLE", sampleY, 30, 500);
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("PNG encoding failed."))),
      "image/png",
    ),
  );
}
