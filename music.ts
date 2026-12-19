import { SectionType, SongSection } from '../types/setlist';

export const CHROMATIC_SCALE = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export const FLAT_TO_SHARP: Record<string, string> = {
  Db: 'C#',
  Eb: 'D#',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
};

export interface ChordMenuGroup {
  label: string;
  options: string[];
}

export const CHORD_MENUS_CONFIG: ChordMenuGroup[] = [
  { label: 'C', options: ['C', 'Csus2', 'Csus4', 'C7', 'Cmaj7', 'C/E'] },
  { label: 'Cm', options: ['Cm', 'Cm7', 'Cmaj7', 'Cm9', 'Cmadd9', 'Cm/Eb'] },
  { label: 'D', options: ['D', 'Dsus2', 'Dsus4', 'D7', 'Dmaj7', 'D/F#'] },
  { label: 'Dm', options: ['Dm', 'Dm7', 'Dmaj7', 'Dm9', 'Dmadd9', 'Dm/F'] },
  { label: 'E', options: ['E', 'Esus2', 'Esus4', 'E7', 'Emaj7', 'E/G#'] },
  { label: 'Em', options: ['Em', 'Em7', 'Emaj7', 'Em9', 'Emadd9', 'Em/G'] },
  { label: 'F', options: ['F', 'Fsus2', 'Fsus4', 'F7', 'Fmaj7', 'F/A'] },
  { label: 'Fm', options: ['Fm', 'Fm7', 'Fmaj7', 'Fm9', 'Fmadd9', 'Fm/Ab'] },
  { label: 'G', options: ['G', 'Gsus2', 'Gsus4', 'G7', 'Gmaj7', 'G/B'] },
  { label: 'Gm', options: ['Gm', 'Gm7', 'Gmaj7', 'Gm9', 'Gmadd9', 'Gm/Bb'] },
  { label: 'A', options: ['A', 'Asus2', 'Asus4', 'A7', 'Amaj7', 'A/C#'] },
  { label: 'Am', options: ['Am', 'Am7', 'Amaj7', 'Am9', 'Amadd9', 'Am/C'] },
  { label: 'B', options: ['B', 'Bsus2', 'Bsus4', 'B7', 'Bmaj7', 'B/D#'] },
  { label: 'Bm', options: ['Bm', 'Bm7', 'Bmaj7', 'Bm9', 'Bmadd9', 'Bm/D'] },
  { label: 'C#', options: ['C#', 'C#sus2', 'C#sus4', 'C#7', 'C#maj7', 'C#/F'] },
  { label: 'C#m', options: ['C#m', 'C#m7', 'C#maj7', 'C#m9', 'C#madd9', 'C#m/E'] },
  { label: 'Eb', options: ['Eb', 'Ebsus2', 'Ebsus4', 'Eb7', 'Ebmaj7', 'Eb/G'] },
  { label: 'Ebm', options: ['Ebm', 'Ebm7', 'Ebmaj7', 'Ebm9', 'Ebmadd9', 'Ebm/Gb'] },
  { label: 'F#', options: ['F#', 'F#sus2', 'F#sus4', 'F#7', 'F#maj7', 'F#/A#'] },
  { label: 'F#m', options: ['F#m', 'F#m7', 'F#maj7', 'F#m9', 'F#madd9', 'F#m/A'] },
  { label: 'Ab', options: ['Ab', 'Absus2', 'Absus4', 'Ab7', 'Abmaj7', 'Ab/C'] },
  { label: 'Abm', options: ['Abm', 'Abm7', 'Abmaj7', 'Abm9', 'Abmadd9', 'Abm/B'] },
  { label: 'Bb', options: ['Bb', 'Bbsus2', 'Bbsus4', 'Bb7', 'Bbmaj7', 'Bb/D'] },
  { label: 'Bbm', options: ['Bbm', 'Bbm7', 'Bbmaj7', 'Bbm9', 'Bbmadd9', 'Bbm/Db'] },
];

export interface SectionMenuGroup {
  placeholder: string;
  options: { value: string; label: string }[];
}

export const SECTION_MENUS_CONFIG: SectionMenuGroup[] = [
  {
    placeholder: 'VERSO',
    options: [
      { value: 'V', label: 'Verso General [V]' },
      { value: 'V1', label: 'Verso 1 [V1]' },
      { value: 'V2', label: 'Verso 2 [V2]' },
      { value: 'V3', label: 'Verso 3 [V3]' },
      { value: 'V4', label: 'Verso 4 [V4]' },
      { value: 'V5', label: 'Verso 5 [V5]' },
    ],
  },
  {
    placeholder: 'CORO',
    options: [
      { value: 'C', label: 'Coro General [C]' },
      { value: 'C1', label: 'Coro 1 [C1]' },
      { value: 'C2', label: 'Coro 2 [C2]' },
      { value: 'C3', label: 'Coro 3 [C3]' },
      { value: 'C4', label: 'Coro 4 [C4]' },
      { value: 'C5', label: 'Coro 5 [C5]' },
    ],
  },
  {
    placeholder: 'PUENTE',
    options: [
      { value: 'B', label: 'Puente General [B]' },
      { value: 'B1', label: 'Puente 1 [B1]' },
      { value: 'B2', label: 'Puente 2 [B2]' },
      { value: 'B3', label: 'Puente 3 [B3]' },
      { value: 'B4', label: 'Puente 4 [B4]' },
      { value: 'B5', label: 'Puente 5 [B5]' },
    ],
  },
  {
    placeholder: 'INTRO',
    options: [
      { value: 'IN', label: 'Intro General [IN]' },
      { value: 'IN1', label: 'Intro 1 [IN1]' },
      { value: 'IN2', label: 'Intro 2 [IN2]' },
      { value: 'IN3', label: 'Intro 3 [IN3]' },
      { value: 'IN4', label: 'Intro 4 [IN4]' },
      { value: 'IN5', label: 'Intro 5 [IN5]' },
    ],
  },
  {
    placeholder: 'OTRO',
    options: [
      { value: 'O', label: 'Otro General [O]' },
      { value: 'O1', label: 'Otro 1 [O1]' },
      { value: 'O2', label: 'Otro 2 [O2]' },
      { value: 'O3', label: 'Otro 3 [O3]' },
      { value: 'O4', label: 'Otro 4 [O4]' },
      { value: 'O5', label: 'Otro 5 [O5]' },
    ],
  },
  {
    placeholder: 'FINAL',
    options: [
      { value: 'F', label: 'Final General [F]' },
      { value: 'F1', label: 'Final 1 [F1]' },
      { value: 'F2', label: 'Final 2 [F2]' },
      { value: 'F3', label: 'Final 3 [F3]' },
      { value: 'F4', label: 'Final 4 [F4]' },
      { value: 'F5', label: 'Final 5 [F5]' },
    ],
  },
  {
    placeholder: 'INST',
    options: [
      { value: 'INS', label: 'Inst General [INS]' },
      { value: 'INS1', label: 'Inst 1 [INS1]' },
      { value: 'INS2', label: 'Inst 2 [INS2]' },
      { value: 'INS3', label: 'Inst 3 [INS3]' },
      { value: 'INS4', label: 'Inst 4 [INS4]' },
      { value: 'INS5', label: 'Inst 5 [INS5]' },
    ],
  },
  {
    placeholder: 'CODA',
    options: [
      { value: 'CODA', label: 'Coda General [CODA]' },
      { value: 'CODA1', label: 'Coda 1 [CODA1]' },
      { value: 'CODA2', label: 'Coda 2 [CODA2]' },
      { value: 'CODA3', label: 'Coda 3 [CODA3]' },
      { value: 'CODA4', label: 'Coda 4 [CODA4]' },
      { value: 'CODA5', label: 'Coda 5 [CODA5]' },
    ],
  },
  {
    placeholder: 'PRE-CORO',
    options: [
      { value: 'PC', label: 'Pre-Coro General [PC]' },
      { value: 'PC1', label: 'Pre-Coro 1 [PC1]' },
      { value: 'PC2', label: 'Pre-Coro 2 [PC2]' },
      { value: 'PC3', label: 'Pre-Coro 3 [PC3]' },
      { value: 'PC4', label: 'Pre-Coro 4 [PC4]' },
      { value: 'PC5', label: 'Pre-Coro 5 [PC5]' },
    ],
  },
];

export function parseSectionTag(rawTag: string): {
  code: string;
  label: string;
  type: SectionType;
  count: string | null;
} {
  let clean = rawTag.trim().toUpperCase();
  let count: string | null = null;
  const countMatch = clean.match(/X\s*(\d+)/);
  if (countMatch) {
    count = countMatch[1];
    clean = clean.replace(/X\s*\d+/, '').trim();
  }

  let type: SectionType = 'verse';
  const code = clean;
  let label = clean;

  if (clean.startsWith('IN') || clean.includes('INTRO')) {
    type = 'intro';
    label = 'Intro ' + clean.replace('IN', '');
  } else if (clean.startsWith('V')) {
    type = 'verse';
    label = 'Verso ' + clean.replace('V', '');
  } else if (clean.startsWith('PC') || clean === 'P' || clean.includes('PRE')) {
    type = 'pre';
    label = 'Pre-coro ' + clean.replace('PC', '').replace('P', '');
  } else if (clean.startsWith('C') && !clean.startsWith('CODA')) {
    type = 'chorus';
    label = clean === 'C' ? 'Coro' : 'Coro ' + clean.replace('C', '');
  } else if (clean.startsWith('B') || clean.includes('PUENTE')) {
    type = 'bridge';
    label = 'Puente ' + clean.replace('B', '');
  } else if (clean.startsWith('INS') || clean.startsWith('S') || clean.includes('SOLO')) {
    type = 'solo';
    label = 'Instrumental ' + clean.replace('INS', '').replace('S', '');
  } else if (clean.startsWith('O')) {
    type = 'outro';
    label = 'Otro ' + clean.replace('O', '');
  } else if (clean.startsWith('F') || clean.includes('FINAL')) {
    type = 'outro';
    label = 'Final ' + clean.replace('F', '');
  } else if (clean.startsWith('CODA')) {
    type = 'outro';
    label = 'Coda ' + clean.replace('CODA', '');
  }

  return { code, label: label.trim(), type, count };
}

export function getBadgeClasses(type: SectionType | string): string {
  switch (type) {
    case 'intro':
      return 'bg-stage-intro text-stage-introText font-bold';
    case 'verse':
      return 'bg-stage-verse text-stage-verseText font-bold';
    case 'pre':
      return 'bg-stage-pre text-stage-preText font-bold';
    case 'chorus':
      return 'bg-stage-chorus text-stage-chorusText font-bold';
    case 'bridge':
      return 'bg-stage-bridge text-stage-bridgeText font-bold';
    case 'solo':
      return 'bg-stage-solo text-stage-soloText font-bold';
    case 'outro':
      return 'bg-stage-outro text-stage-outroText font-bold';
    default:
      return 'bg-zinc-700 text-white font-bold';
  }
}

export function transposeChordLine(text: string, steps: number): string {
  if (steps === 0) return text;
  return text.replace(/\{(.*?)\}/g, (_match, chord: string) => {
    const cleanChord = chord.trim();
    const transposed = cleanChord.replace(
      /([A-G][b#]?)(m|maj|min|aug|dim|sus\d*|\d*)?(\/[A-G][b#]?)?/g,
      (fullMatch, root: string, modifier = '', bass = '') => {
        const normalizedRoot = FLAT_TO_SHARP[root] || root;
        const rootIndex = CHROMATIC_SCALE.indexOf(normalizedRoot);
        if (rootIndex === -1) return fullMatch;

        let newRootIndex = (rootIndex + steps) % 12;
        if (newRootIndex < 0) newRootIndex += 12;
        const newRoot = CHROMATIC_SCALE[newRootIndex];

        let newBass = '';
        if (bass) {
          const bassNote = bass.replace('/', '');
          const normalizedBass = FLAT_TO_SHARP[bassNote] || bassNote;
          const bassIndex = CHROMATIC_SCALE.indexOf(normalizedBass);
          if (bassIndex !== -1) {
            let newBassIndex = (bassIndex + steps) % 12;
            if (newBassIndex < 0) newBassIndex += 12;
            newBass = '/' + CHROMATIC_SCALE[newBassIndex];
          } else {
            newBass = bass;
          }
        }
        return newRoot + modifier + newBass;
      }
    );
    return `{${transposed}}`;
  });
}

export function getCalculatedKey(origKeyStr: string, transposeSteps: number): string {
  if (!origKeyStr) return 'C';
  const trimmed = origKeyStr.trim();
  const cleanRoot = trimmed.split('/')[0].replace(/m|maj|min|aug|dim|sus\d*|\d*/g, '');
  const normalized = FLAT_TO_SHARP[cleanRoot] || cleanRoot;
  let idx = CHROMATIC_SCALE.indexOf(normalized);
  if (idx === -1) idx = 0;
  let newIdx = (idx + transposeSteps) % 12;
  if (newIdx < 0) newIdx += 12;
  return CHROMATIC_SCALE[newIdx] + trimmed.substring(cleanRoot.length);
}

export function getRootIndex(origKeyStr: string): number {
  if (!origKeyStr) return 0;
  const cleanRoot = origKeyStr.trim().split('/')[0].replace(/m|maj|min|aug|dim|sus\d*|\d*/g, '');
  const idx = CHROMATIC_SCALE.indexOf(FLAT_TO_SHARP[cleanRoot] || cleanRoot);
  return idx === -1 ? 0 : idx;
}

export function parseChordProInput(rawText: string): SongSection[] {
  const lines = rawText.split('\n');
  const sections: SongSection[] = [];
  let secIndex = 0;
  let currentSec: SongSection = {
    id: `sec-${secIndex}-V1`,
    code: 'V1',
    label: 'Verso 1',
    type: 'verse',
    count: null,
    lines: [],
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    const match = trimmed.match(/^\[(.*?)\]/);
    if (match && !trimmed.includes(' ')) {
      if (currentSec.lines.length > 0) {
        sections.push(currentSec);
        secIndex++;
      }
      const parsed = parseSectionTag(match[1]);
      currentSec = { id: `sec-${secIndex}-${parsed.code || 'S'}`, ...parsed, lines: [] };
      return;
    }
    if (trimmed !== '') currentSec.lines.push(line);
  });
  if (currentSec.lines.length > 0) sections.push(currentSec);
  return sections;
}

export function songSectionsToRawText(sections: SongSection[] | undefined): string {
  if (!sections || !Array.isArray(sections)) return '';
  let rawContent = '';
  sections.forEach((sec) => {
    rawContent += `[${sec.code}${sec.count ? ' x' + sec.count : ''}]\n`;
    (sec.lines || []).forEach((line) => {
      rawContent += line + '\n';
    });
    rawContent += '\n';
  });
  return rawContent.trim();
}

export function autoFormatChordPro(raw: string): string {
  const lines = raw.split('\n');
  const formattedLines: string[] = [];

  const singleChordPattern =
    '[A-G][b#]?(?:m|maj|min|aug|dim|sus\\d*|add\\d*|\\d+)*(?:\\/[A-G][b#]?)?';
  const chordLineRegex = new RegExp(`^\\s*(${singleChordPattern}\\s*)+$`);
  const globalChordRegex = new RegExp(`(${singleChordPattern})`, 'g');
  const wordChordRegex = new RegExp(`\\b(${singleChordPattern})\\b`, 'g');

  for (let i = 0; i < lines.length; i++) {
    const originalLine = lines[i];
    const trimmedLine = originalLine.trim();

    if (!trimmedLine) {
      formattedLines.push('');
      continue;
    }

    const lowerLine = trimmedLine.toLowerCase().replace(/:$/, '');
    if (
      lowerLine.includes('pre-coro') ||
      lowerLine.includes('precoro') ||
      lowerLine.includes('pre chorus')
    ) {
      formattedLines.push('[PC]');
      continue;
    } else if (lowerLine.includes('verso') || lowerLine.includes('verse')) {
      const num = trimmedLine.match(/\d+/) || ['1'];
      formattedLines.push(`[V${num[0]}]`);
      continue;
    } else if (lowerLine.includes('coro') || lowerLine.includes('chorus')) {
      const num = trimmedLine.match(/\d+/) || [''];
      formattedLines.push(`[C${num[0]}]`);
      continue;
    } else if (lowerLine.includes('puente') || lowerLine.includes('bridge')) {
      formattedLines.push('[B]');
      continue;
    } else if (lowerLine.includes('intro')) {
      formattedLines.push('[IN]');
      continue;
    } else if (lowerLine.includes('outro') || lowerLine.includes('final')) {
      formattedLines.push('[O]');
      continue;
    } else if (trimmedLine.startsWith('[') && trimmedLine.endsWith(']')) {
      formattedLines.push(trimmedLine);
      continue;
    }

    if (chordLineRegex.test(originalLine) && i + 1 < lines.length) {
      const processedChordLine = originalLine.replace(globalChordRegex, '{$1}');
      formattedLines.push(processedChordLine);
      formattedLines.push(lines[i + 1]);
      i++;
    } else {
      const cleaned = originalLine.replace(wordChordRegex, (match) => {
        if ((match === 'A' || match === 'E') && /[a-z]{2,}/.test(trimmedLine)) {
          return match;
        }
        if (match.length <= 6) return `{${match}}`;
        return match;
      });
      formattedLines.push(cleaned);
    }
  }

  return formattedLines.join('\n');
}

export function isChordOnlyLine(lineText: string): boolean {
  const cleaned = lineText.replace(/\{[^}]*\}/g, '').trim();
  return cleaned === '';
}

export interface InlineToken {
  type: 'chord' | 'lyric';
  text: string;
}

export function tokenizeChordLine(lineText: string): InlineToken[] {
  const regex = /\{(.*?)\}/g;
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(lineText)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'lyric', text: lineText.substring(lastIndex, match.index) });
    }
    tokens.push({ type: 'chord', text: match[1].trim() });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < lineText.length) {
    tokens.push({ type: 'lyric', text: lineText.substring(lastIndex) });
  }
  return tokens;
}

export interface ChordStackSegment {
  chord: string;
  lyric: string;
}

export function parseInlineChordStacks(lineText: string): ChordStackSegment[] {
  const segments: ChordStackSegment[] = [];
  const firstBraceIdx = lineText.indexOf('{');
  let cursor = 0;

  if (firstBraceIdx > 0) {
    segments.push({ chord: '', lyric: lineText.slice(0, firstBraceIdx) });
    cursor = firstBraceIdx;
  }

  const remaining = lineText.slice(cursor);
  const segmentRegex = /\{([^}]*)\}([^{]*)/g;
  let match: RegExpExecArray | null;
  while ((match = segmentRegex.exec(remaining)) !== null) {
    segments.push({ chord: match[1], lyric: match[2] });
  }
  return segments;
}
