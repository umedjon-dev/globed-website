"use client";

import { Fragment } from "react";

/**
 * Minimal, safe markdown renderer (no HTML injection): paragraphs, ## headings, > quotes,
 * - / 1. lists, **bold**, *italic*, `code`, [links](https://…) and ![images](https://…).
 */
function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\))|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    if (m[1]) {
      // eslint-disable-next-line @next/next/no-img-element
      out.push(<img key={k} src={m[3]} alt={m[2]} className="rounded-[12px] my-2 max-w-full" loading="lazy" />);
    } else if (m[4]) {
      out.push(
        <a key={k} href={m[6]} target="_blank" rel="noopener noreferrer nofollow" className="underline font-semibold">
          {m[5]}
        </a>
      );
    } else if (m[7]) out.push(<strong key={k}>{m[8]}</strong>);
    else if (m[9]) out.push(<em key={k}>{m[10]}</em>);
    else if (m[11])
      out.push(
        <code key={k} className="px-1.5 py-0.5 rounded-[6px] bg-[var(--bg-sunken)] font-[family-name:var(--font-code)] text-[0.9em]">
          {m[12]}
        </code>
      );
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source, className, lang }: { source: string; className?: string; lang?: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const key = `b${b++}`;
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      const cls = h[1].length === 1 ? "t-h3" : "t-h4";
      blocks.push(
        <h3 key={key} className={`${cls} mt-4 mb-1`}>
          {inline(h[2], key)}
        </h3>
      );
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(
        <blockquote key={key} className="border-l-4 border-[var(--border-strong)] pl-4 my-3 italic sec2">
          {inline(buf.join(" "), key)}
        </blockquote>
      );
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={key} className={`${ordered ? "list-decimal" : "list-disc"} pl-6 my-2 grid gap-1`}>
          {items.map((it, j) => (
            <li key={j}>{inline(it, `${key}-${j}`)}</li>
          ))}
        </Tag>
      );
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++]);
    blocks.push(
      <p key={key} className="my-2">
        {buf.map((l, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {inline(l, `${key}-${j}`)}
          </Fragment>
        ))}
      </p>
    );
  }
  return (
    <div className={className} lang={lang}>
      {blocks}
    </div>
  );
}

/** Plain-text excerpt (markdown syntax stripped). */
export function excerpt(source: string, max = 260): string {
  const plain = source
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/^\s*[-]\s+/gm, "• ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}
