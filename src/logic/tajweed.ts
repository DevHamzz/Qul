/**
 * Parses tajweed-marked text into coloured segments. It only SPLITS the string; it never
 * changes a character of the Arabic, so concatenating segment texts returns the plain text
 * (verse-end markers excluded).
 *
 * Markup handled: <tajweed class=ghunnah>…</tajweed> and <span class="ghn">…</span>, plus <span class=end>١</span>.
 * The Quran Foundation docs confirm only that rules are "embedded in text as tajweed html tags" and show no
 * example. Two class-name families exist in public tajweed data: long names (ikhfa_shafawi, idgham_ghunnah …)
 * and short legacy ones (ikhf_shfw, idgh_ghn, ghn, qlq …, seen in a third-party parser, not in QF's docs).
 * Both are accepted and mapped to one canonical rule. Run tools/ingest/check-tajweed.ts on real importer output
 * to confirm which family the API returns. Unknown classes still render (uncoloured); no letter is ever dropped.
 */
/** Short legacy class names → the long names used as keys below. */
const ALIASES: Record<string, string> = {
  ghn: 'ghunnah', qlq: 'qalqalah', qalaqah: 'qalqalah', ikhf: 'ikhfa', ikhf_shfw: 'ikhfa_shafawi', iqlb: 'iqlab',
  idgh_ghn: 'idgham_ghunnah', idgh_w_ghn: 'idgham_wo_ghunnah', idghm_shfw: 'idgham_shafawi', idgh_mus: 'idgham_mutlaq_or_mutajanisayn',
};
export const canonicalRule = (cls: string) => ALIASES[cls] ?? cls;

export type Segment = { text: string; rule?: string };

export function parseTajweed(markup: string): Segment[] {
  const out: Segment[] = [];
  // 1: tajweed-tag class, 2: its text, 3: span class, 4: its text. A span with class "end" is the verse-end marker.
  const re = /<tajweed\s+class=["']?([a-z0-9_]+)["']?[^>]*>([\s\S]*?)<\/tajweed>|<span\s+class=["']?([a-z0-9_]+)["']?[^>]*>([\s\S]*?)<\/span>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const plain = (t: string) => { if (t) out.push({ text: t.replace(/<[^>]*>/g, '') }); };
  while ((m = re.exec(markup))) {
    plain(markup.slice(last, m.index));
    if (m[1]) out.push({ text: m[2], rule: canonicalRule(m[1]) });
    else if (m[3] && m[3] !== 'end') out.push({ text: m[4], rule: canonicalRule(m[3]) });
    last = re.lastIndex;
  }
  plain(markup.slice(last));
  return out.filter((s) => s.text.length > 0);
}

/** Legend groups. Colour is never the only cue: the reader also shows the rule name in the legend. */
export const RULE_COLORS: Record<string, { label: string; color: string }> = {
  ghunnah: { label: 'Ghunnah', color: '#B45309' },
  ikhfa: { label: 'Ikhfa', color: '#9A3412' },
  ikhfa_shafawi: { label: 'Ikhfa shafawi', color: '#9A3412' },
  iqlab: { label: 'Iqlab', color: '#1D4ED8' },
  idgham_ghunnah: { label: 'Idgham with ghunnah', color: '#047857' },
  idgham_wo_ghunnah: { label: 'Idgham without ghunnah', color: '#047857' },
  qalqalah: { label: 'Qalqalah', color: '#7E22CE' },
  madda_normal: { label: 'Madd (2)', color: '#BE123C' },
  madda_permissible: { label: 'Madd (2/4/6)', color: '#BE123C' },
  madda_necessary: { label: 'Madd (6)', color: '#BE123C' },
  madda_obligatory: { label: 'Madd (4/5)', color: '#BE123C' },
  ham_wasl: { label: 'Hamzat wasl', color: '#525252' },
  laam_shamsiyah: { label: 'Lam shamsiyyah', color: '#525252' },
  idgham_shafawi: { label: 'Idgham shafawi', color: '#047857' },
  idgham_mutajanisayn: { label: 'Idgham mutajanisayn', color: '#047857' },
  idgham_mutaqaribayn: { label: 'Idgham mutaqaribayn', color: '#047857' },
  idgham_mutlaq_or_mutajanisayn: { label: 'Idgham (mutlaq/mutajanisayn)', color: '#047857' },
  slnt: { label: 'Silent', color: '#525252' },
};
