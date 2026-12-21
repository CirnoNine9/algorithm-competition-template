import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { bundledLanguages, codeToTokens, type BundledLanguage, type ThemedToken } from '../../../../../projects/markdown2pdf/node_modules/shiki';
import { renderMarkdownDocument } from '../../../../../projects/markdown2pdf/src/html';
import type { ExportConfig } from '../../../../../projects/markdown2pdf/src/config';

const workspaceRoot = path.resolve(process.argv[2] ?? process.cwd());
const outputRoot = path.resolve(
  process.argv[3] ?? path.join(workspaceRoot, 'output', 'html')
);
const templateRoot = path.join(workspaceRoot, '模板');
const markdown2pdfRoot = path.resolve(
  workspaceRoot,
  '../../../../../projects/markdown2pdf'
);

const categoryDirectories = [
  '01-数论',
  '02-计算几何',
  '03-数据结构',
  '04-字符串',
  '05-图论与网络流',
  '06-多项式',
  '07-杂项',
] as const;

const categoryDescriptions: Record<string, string> = {
  '01-数论': '组合数、同余、离散对数、筛法与质因数分解',
  '02-计算几何': '点、直线、多边形、圆、凸包、闵可夫斯基和、半平面交与 Delaunay 三角剖分',
  '03-数据结构': '树状数组、平衡树、树链剖分、动态树与重心分解',
  '04-字符串': 'KMP、后缀自动机',
  '05-图论与网络流': '强连通分量、边双与点双连通分量、2-SAT、匹配性质、网络流',
  '06-多项式': '变换、形式幂级数、求值与线性递推',
  '07-杂项': 'i128 辅助、自适应辛普森、Python 常用标准库接口',
};

type PageKind = 'template-index' | 'category' | 'document';

interface CodeFence {
  language: string;
  code: string;
}

interface DocumentSection {
  title: string;
}

interface RenderedSection extends DocumentSection {
  id: string;
}

interface TemplateDocument {
  sourceRelative: string;
  outputRelative: string;
  title: string;
  categoryDirectory?: string;
  categoryTitle?: string;
  markdown: string;
  kind: PageKind;
  purpose: string;
  complexity: string;
  sections: DocumentSection[];
}

interface CategoryRecord {
  directory: string;
  title: string;
  index: TemplateDocument;
  documents: TemplateDocument[];
}

const renderConfig: ExportConfig = {
  theme: 'academic',
  codeTheme: 'github-dark',
  pageFormat: 'A4',
  margin: { top: '16mm', right: '16mm', bottom: '16mm', left: '16mm' },
  fontFamily: '"Microsoft YaHei", "Segoe UI", Arial, sans-serif',
  beamerFooterText: '',
};

function toPosix(value: string): string {
  return value.replace(/\\/g, '/');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '&#10;');
}

function stripInlineMarkdown(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/\\([_{}])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitle(markdown: string, fallback: string): string {
  const title = markdown.match(/^#\s+([^\r\n]+)/m)?.[1];
  return stripInlineMarkdown(title ?? fallback);
}

function extractSecondLevelHeadings(markdown: string): DocumentSection[] {
  const sections: DocumentSection[] = [];
  const lines = markdown.split(/\r?\n/);
  let fence: { marker: string; length: number } | undefined;

  for (const line of lines) {
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (
        fenceMatch &&
        fenceMatch[1][0] === fence.marker &&
        fenceMatch[1].length >= fence.length &&
        fenceMatch[2].trim() === ''
      ) {
        fence = undefined;
      }
      continue;
    }
    if (fenceMatch) {
      fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length };
      continue;
    }
    const title = line.match(/^##\s+(.+)$/)?.[1];
    if (title) sections.push({ title: stripInlineMarkdown(title) });
  }

  return sections;
}

function extractCallout(markdown: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = markdown.match(new RegExp(`^>\\s*\\*\\*${escaped}：\\*\\*\\s*([^\\r\\n]+)`, 'm'));
  return stripInlineMarkdown(match?.[1] ?? '');
}

function extractCodeFences(markdown: string): CodeFence[] {
  return [...markdown.matchAll(/^```([^\r\n]*)\r?\n([\s\S]*?)^```\s*$/gm)].map(
    (match) => ({
      language: match[1].trim().split(/\s+/)[0] || 'text',
      code: match[2].replace(/\r\n/g, '\n'),
    })
  );
}

function sourceToOutput(sourceRelative: string): string {
  const normalized = toPosix(sourceRelative);
  if (normalized === 'README.md') return 'index.html';
  if (normalized.endsWith('/README.md')) {
    return normalized.replace(/\/README\.md$/i, '/index.html');
  }
  if (normalized.toLowerCase().endsWith('.md')) {
    return normalized.replace(/\.md$/i, '.html');
  }
  throw new Error(`Unsupported source path: ${sourceRelative}`);
}

function relativeHref(fromOutput: string, toOutput: string): string {
  const fromDirectory = path.dirname(fromOutput.replace(/\//g, path.sep));
  let result = toPosix(path.relative(fromDirectory, toOutput.replace(/\//g, path.sep)));
  if (!result) result = path.basename(toOutput);
  if (!result.startsWith('.')) result = `./${result}`;
  return result;
}

function outputRootHref(fromOutput: string): string {
  const fromDirectory = path.dirname(fromOutput.replace(/\//g, path.sep));
  let result = toPosix(path.relative(fromDirectory, '.'));
  if (!result) return './';
  if (!result.endsWith('/')) result += '/';
  return result;
}

function normalizeResolvedSource(fromSource: string, target: string): string {
  const fromDirectory = path.posix.dirname(toPosix(fromSource));
  return path.posix.normalize(path.posix.join(fromDirectory, target));
}

function rewriteMarkdownLinks(
  markdown: string,
  sourceRelative: string,
  outputRelative: string,
  sourceOutputMap: Map<string, string>
): string {
  const parts = markdown.split(/(\r?\n)/);
  let fence: { marker: string; length: number } | undefined;

  for (let index = 0; index < parts.length; index += 2) {
    const line = parts[index];
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);

    if (fence) {
      if (
        fenceMatch &&
        fenceMatch[1][0] === fence.marker &&
        fenceMatch[1].length >= fence.length &&
        fenceMatch[2].trim() === ''
      ) {
        fence = undefined;
      }
      continue;
    }

    if (fenceMatch) {
      fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length };
      continue;
    }

    parts[index] = line.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label: string, rawTarget: string) => {
      const target = rawTarget.trim();
      if (/^(https?:|mailto:|#)/i.test(target)) return match;

      const [filePart, fragment] = target.split('#', 2);
      const decodedFile = decodeURIComponent(filePart);
      const resolvedSource = normalizeResolvedSource(sourceRelative, decodedFile);
      const mappedOutput = sourceOutputMap.get(resolvedSource);

      if (!mappedOutput) return label;

      const href = `${relativeHref(outputRelative, mappedOutput)}${fragment ? `#${fragment}` : ''}`;
      return `[${label}](${href})`;
    });
  }

  return parts.join('');
}

type CodeTint = '' | 'keyword' | 'type' | 'namespace' | 'function' | 'macro' | 'number' | 'string' | 'comment';
interface CodePart {
  text: string;
  scope: string;
  literal: boolean;
  tint: CodeTint;
}
const idPattern = '[_\\p{ID_Start}][_\\p{ID_Continue}]*';
const cppWord = new RegExp(`^${idPattern}`, 'u');
const wordPattern = new RegExp(`${idPattern}|[()[\\]{}]`, 'gu');
const cppBuiltins = new Set('auto bool char char8_t char16_t char32_t double float int long short signed unsigned void wchar_t __int128 __int128_t __uint128_t'.split(' '));
const cppTemplates = new Set(
  ('array vector deque list forward_list map multimap unordered_map unordered_multimap set multiset unordered_set ' +
    'unordered_multiset stack queue priority_queue basic_string basic_string_view bitset pair tuple complex ratio ' +
    'function optional variant span allocator unique_ptr shared_ptr weak_ptr reference_wrapper integral_constant ' +
    'less greater hash numeric_limits iterator_traits reverse_iterator move_iterator initializer_list').split(' ')
);
const cppAliases = new Set(
  ('string wstring u8string u16string u32string string_view wstring_view u8string_view u16string_view u32string_view ' +
    'istream ostream iostream ifstream ofstream fstream istringstream ostringstream stringstream size_t ptrdiff_t ' +
    'int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t intptr_t uintptr_t mt19937 mt19937_64 ' +
    'i64 u64 i128 u128 pii Point Line Circle Poly').split(' ')
);

function colorParts(tokens: ThemedToken[][]): CodePart[][] {
  return tokens.map((line) => line.flatMap((token) =>
    (token.explanation ?? [{ content: token.content, scopes: [] }]).map(({ content: text, scopes }) => {
      const names = scopes.map((scope) => scope.scopeName);
      const scope = names.at(-1) ?? '';
      let tint: CodeTint = '';
      if (names.some((s) => /^(comment|punctuation\.definition\.comment)\b/.test(s))) tint = 'comment';
      else if (token.color?.toLowerCase() === '#ce9178' || names.some((s) =>
        /^(string|punctuation\.definition\.string|constant\.character)\b/.test(s))) tint = 'string';
      else if (/^(constant\.numeric|keyword\.other\.unit|punctuation\.separator\.constant\.numeric)\b/.test(scope)) tint = 'number';
      else if (/^entity\.name\.(namespace|scope-resolution)\b/.test(scope)) tint = 'namespace';
      else if (/^entity\.name\..+\.preprocessor\./.test(scope) || /^punctuation\.definition\.directive\./.test(scope)) tint = 'macro';
      else if (/^(entity\.name\.type|support\.(type|class))\b/.test(scope)) tint = 'type';
      else if (/^(entity\.name\.function|support\.function|meta\.function-call\.generic\.python)\b/.test(scope)) tint = 'function';
      else if (/^(storage\.|keyword\.(?!operator\.)|keyword\.operator\.(cast|new|delete|sizeof|alignof|alignas|typeid|noexcept|and|or|not|xor|is|in)\b|constant\.language\.|variable\.language\.)/.test(scope)) tint = 'keyword';
      // 只有注释、字符串和数值不参与同名标识符查询。
      const literal = tint === 'comment' || tint === 'string' || tint === 'number';
      return { text, scope, literal, tint };
    })
  ));
}

// 只补全比赛模板中常见的类型上下文，不把分词器当成 C++ 语义分析器。
function cppColors(parts: CodePart[][]): Map<number, CodeTint> {
  const source = parts.map((line) => line.map((part) => part.literal ? ' '.repeat(part.text.length) : part.text).join('')).join('\n');
  const words: { text: string; scope: string; tint: CodeTint; start: number; end: number }[] = [];
  let offset = 0;
  for (const line of parts) {
    for (const part of line) {
      if (!part.literal) {
        for (const match of part.text.matchAll(wordPattern)) {
          const text = match[0], start = offset + match.index!;
          if (cppWord.test(text)) words.push({ text, start, end: start + text.length, scope: part.scope, tint: part.tint });
        }
      }
      offset += part.text.length;
    }
    offset++;
  }

  const wordAt = new Map(words.map((word) => [word.start, word]));
  const local = new Set<string>(), macros = new Set<string>();
  const typeDeclarations = new Set<number>();
  const addType = ({ text, start }: typeof words[number]) => {
    local.add(text);
    typeDeclarations.add(start);
  };
  for (const word of words) {
    const before = source.slice(Math.max(0, word.start-70), word.start);
    const after = source.slice(word.end);
    if (/\b(?:class|struct|union|enum(?:\s+class)?)\s+$/.test(before) ||
        (/\busing\s+$/.test(before) && /^\s*=(?!=)/.test(after))) addType(word);
    if (/\btypedef\b[^;{}\n]*\s+$/.test(before) && /^\s*;/.test(after)) addType(word);
    if (/(?:^|\n)\s*#\s*define\s+$/.test(before)) macros.add(word.text);
  }

  // 跳过模板实参内成组的表达式。< > 仅作类型上下文判断，不参与彩色括号配对。
  const templateEnd = (start: number) => {
    if (source[start] !== '<' || source[start+1] === '<' || source[start+1] === '=' || source[start+1] === '>') return -1;
    let depth = 1, group = 0;
    for (let at = start+1; at < Math.min(source.length, start+600); at++) {
      const c = source[at];
      if (c === '(' || c === '[' || c === '{') group++;
      else if (c === ')' || c === ']' || c === '}') {
        if (!group) return -1;
        group--;
      } else if (!group) {
        if (c === ';' || c === '=' || source.startsWith('&&', at) || source.startsWith('||', at)) return -1;
        if (c === '<') depth++;
        if (c === '>' && --depth === 0) return at+1;
      }
    }
    return -1;
  };

  const afterSpace = (at: number) => at + (source.slice(at).match(/^\s*/)?.[0].length ?? 0);
  const templateClose = (end: number) => templateEnd(afterSpace(end));
  const deducedDecl = new RegExp(`^\\s+${idPattern}\\s*[(={]`, 'u');
  const hasAlias = (text: string) => local.has(text) || cppAliases.has(text);
  const isKnown = (text: string) => hasAlias(text) || cppBuiltins.has(text) || cppTemplates.has(text);

  // 局部同名变量优先于类型猜测，例如 int vector; vector < hi > lo。
  const scopeAt = new Int32Array(source.length);
  const scopeEnds = new Map<number, number>();
  const stack = [-1];
  for (let at = 0; at < source.length; at++) {
    scopeAt[at] = stack.at(-1)!;
    if (source[at] === '{') stack.push(at);
    if (source[at] === '}' && stack.length > 1) scopeEnds.set(stack.pop()!, at);
  }
  const valueNames = new Map<string, { start: number; end: number }[]>();
  const values = new Set<number>();
  const noteValue = (word: typeof words[number]) => {
    if (values.has(word.start) || typeDeclarations.has(word.start)) return;
    values.add(word.start);
    if (!isKnown(word.text)) return;
    const after = source.slice(word.end);
    const body = /^variable\.parameter\./.test(word.scope) ? after.match(/^[^;{}]*\)\s*[^;{}]*\{/) : null;
    const scope = body ? word.end + body[0].length-1 : scopeAt[word.start];
    const spans = valueNames.get(word.text) ?? [];
    spans.push({ start: word.start, end: scopeEnds.get(scope) ?? source.length });
    valueNames.set(word.text, spans);
  };
  for (const word of words) {
    if (/^variable\.parameter\./.test(word.scope)) noteValue(word);
    if (!cppBuiltins.has(word.text) && !hasAlias(word.text) && !cppTemplates.has(word.text)) continue;
    const close = templateClose(word.end);
    if (cppTemplates.has(word.text) && close < 0 && !deducedDecl.test(source.slice(word.end))) continue;
    const rest = source.slice(close < 0 ? word.end : close);
    const prefix = rest.match(/^\s*(?:(?:const\b|volatile\b|[*&])\s*)*/)?.[0] ?? '';
    if (prefix.length === 0) continue;
    const name = wordAt.get((close < 0 ? word.end : close) + prefix.length);
    if (!name || cppBuiltins.has(name.text) || /^(?:const|volatile|return|operator)$/.test(name.text)) continue;
    if (/^entity\.name\.function\.(definition|prototype)\b/.test(name.scope)) continue;
    if (/[;=,{()[\]]/.test(source[afterSpace(name.end)] ?? '')) noteValue(name);
  }

  const roles = new Map<number, CodeTint>();
  for (const { text: word, start, end, scope, tint } of words) {
    const before = source.slice(Math.max(0, start-110), start);
    const after = source.slice(end);
    const close = templateClose(end);
    const namespace = before.match(/([_\p{ID_Start}][_\p{ID_Continue}]*)\s*::\s*$/u)?.[1];
    const std = /(?:^|[^:\w])(?:::)?std\s*::\s*(?:(?:pmr|chrono|ranges|filesystem|__cxx11)\s*::\s*)*$/.test(before);
    const member = /(?:\.|->)\s*$/.test(before) && !scope.startsWith('storage.type.return-type');
    const hidden = !std && (valueNames.get(word)?.some((v) => v.start <= start && start < v.end) ?? false);
    const templateType = cppTemplates.has(word) &&
      (close >= 0 || /^\s*[{]/.test(after) || std || deducedDecl.test(after));
    // 已有合适的命名空间、形参类型、显式泛型、cast 或构造上下文才补类型。
    const aliasUse = hasAlias(word) && (tint === 'type' || scope.includes('constructor') ||
      std || close >= 0 || /^\s*(?:[\w*&({]|::)/.test(after) || /[<,]\s*$/.test(before) && /^\s*[,>]/.test(after) ||
      /[<(]\s*$/.test(before) && /^\s*[>)]/.test(after));
    const nestedType = /^(?:iterator|const_iterator|reverse_iterator|const_reverse_iterator|value_type|size_type|difference_type|iterator_category)$/.test(word) &&
      /(?:>|\b[_\p{ID_Start}][_\p{ID_Continue}]*)\s*::\s*$/u.test(before) && tint !== 'function' &&
      (/^\s*(?:[\w*&]|[,>;])/.test(after) || /\btypename\b[^;{}]*$/.test(before));
    let role = tint;
    if (typeDeclarations.has(start)) role = 'type';
    else if (cppBuiltins.has(word)) role = 'keyword';
    else if (macros.has(word) && !namespace && !member && !hidden) role = 'macro';
    else if (values.has(start) || hidden) role = '';
    else if (!member && (nestedType || ((!namespace || std) && (templateType || aliasUse)))) role = 'type';
    else if (scope === 'entity.name.type.template.cpp' &&
      !/\b(?:class|typename|struct)\s+$/.test(before)) role = '';
    else if (scope.startsWith('entity.name.function.call.initializer.') ||
      scope.startsWith('entity.name.type.parameter') && /^\s*[+/%^!=]/.test(after)) role = '';
    roles.set(start, role);
  }
  return roles;
}


// Shiki 与 Markdown 渲染器共用同一份离线语法库。只保存一套 DOM，两种配色共用。
function renderEditor(tokens: ThemedToken[][], text: string, cpp: boolean): string {
  const parts = colorParts(tokens);
  const roles = cpp ? cppColors(parts) : null;
  const lines = text.split('\n');
  const stack: { char: string; row: number; col: number; pos: number }[] = [];
  const html = lines.map(() => [] as string[]);
  const guides = lines.map(() => [] as string[]);
  const opens = '([{', closes = ')]}';
  const bracket = (char: string, row: number, col: number) => {
    const pos = html[row].push(char)-1;
    if (opens.includes(char)) {
      stack.push({ char, row, col, pos });
      return;
    }
    const start = stack[stack.length-1];
    if (!start || opens.indexOf(start.char) !== closes.indexOf(char)) return;
    stack.pop();
    const cls = `depth-${stack.length%3}`;
    html[start.row][start.pos] = `<span class="br ${cls}">${start.char}</span>`;
    html[row][pos] = `<span class="br ${cls}">${char}</span>`;

    // 引导线仅用于可准确按等宽字符定位的列。行号和线均不向代码里插入字符。
    if (/[^\x20-\x7e]/.test(lines[start.row].slice(0, start.col) + lines[row].slice(0, col))) return;
    const single = row === start.row;
    if (!single && lines[row].slice(0, col).trim()) return;
    const left = single ? start.col+1 : col;
    const width = single ? col-left : Math.max(0, start.col-col);
    if (single && width === 0) return;
    guides[start.row].push(
      `<i aria-hidden="true" class="guide ${cls}${single ? '' : ' vertical'}"` +
      ` style="left:${left}ch;width:${width}ch;height:${Math.max(0, row-start.row-1)}lh"></i>`
    );
  };

  let offset = 0;
  parts.forEach((line, row) => {
    const out = html[row];
    let col = 0;
    for (const { text: content, tint, literal } of line) {
      if (literal || (tint === 'macro' && content === '#')) {
        out.push(`<span class="${tint}">${escapeHtml(content)}</span>`);
      } else {
        let at = 0;
        for (const match of content.matchAll(wordPattern)) {
          out.push(escapeHtml(content.slice(at, match.index)));
          const word = match[0], position = col + match.index!;
          if (opens.includes(word) || closes.includes(word)) bracket(word, row, position);
          else {
            const role = roles?.get(offset + position) ?? tint;
            out.push(`<span class="ident${role ? ' ' + role : ''}">${escapeHtml(word)}</span>`);
          }
          at = match.index! + word.length;
        }
        out.push(escapeHtml(content.slice(at)));
      }
      col += content.length;
    }
    if (col !== lines[row].length) throw new Error(`Token length mismatch at line ${row+1}`);
    offset += col+1;
  });
  return html.map((parts, row) =>
    `<span class="line">${guides[row].join('')}${parts.join('')}</span>`
  ).join('\n');
}

async function renderCodeBlock(fence: CodeFence, index: number, total: number): Promise<string> {
  const lang = fence.language === 'py' ? 'python' : fence.language;
  const label = lang === 'cpp' ? 'C++' : lang === 'python' ? 'Python' : lang;
  const text = fence.code.replace(/\n$/, '');
  const grammar = Object.hasOwn(bundledLanguages, lang) ? lang as BundledLanguage : 'text';
  const { tokens } = await codeToTokens(text, { lang: grammar, theme: 'dark-plus', includeExplanation: 'scopeName' });
  const step = (n: number, title: string, arrow: string) => n > 0 && n <= total
    ? `<a href="#code-${n}" title="${title}" aria-label="${title}">${arrow}</a>` : '';
  return [
    `<div class="code-block" id="code-${index}">`,
    '  <div class="code-toolbar">',
    `    <span class="code-language">${escapeHtml(label)}</span><span class="line-count">${tokens.length} 行</span>`,
    total > 1 ? `<span class="code-step">${step(index-1, '上一段代码', '↑')}${index}/${total}${step(index+1, '下一段代码', '↓')}</span>` : '',
    '    <span class="code-hint">双击标识符查找同名项</span>',
    '    <div class="word-nav" hidden>',
    '      <span class="word-status" aria-live="polite"></span>',
    '      <button type="button" data-word="-1" aria-label="上一处" title="上一处 (Alt+↑)">↑</button>',
    '      <button type="button" data-word="1" aria-label="下一处" title="下一处 (Alt+↓)">↓</button>',
    '      <button type="button" data-word="0" aria-label="清除高亮" title="清除高亮 (Esc)">×</button>',
    '    </div>',
    '    <div class="code-size">',
    '      <button type="button" data-zoom="-1" title="减小字号" aria-label="减小代码字号">A−</button>',
    '      <button type="button" data-zoom="1" title="增大字号" aria-label="增大代码字号">A+</button>',
    '    </div>',
    '    <button class="copy-code-button" type="button" aria-live="polite">复制代码</button>',
    '  </div>',
    `  <pre class="shiki" tabindex="0" aria-label="${escapeAttribute(label)} 只读代码，双击标识符高亮同名项"><code>${renderEditor(tokens, text, lang === 'cpp')}</code></pre>`,
    `  <textarea class="code-source" tabindex="-1" aria-hidden="true">${escapeHtml(fence.code)}</textarea>`,
    '</div>',
  ].join('\n');
}

async function renderMarkdownBody(
  document: TemplateDocument,
  sourceOutputMap: Map<string, string>
): Promise<string> {
  const rewritten = rewriteMarkdownLinks(
    document.markdown,
    document.sourceRelative,
    document.outputRelative,
    sourceOutputMap
  );
  const rendered = await renderMarkdownDocument({
    sourcePath: path.join(workspaceRoot, document.sourceRelative.replace(/\//g, path.sep)),
    content: rewritten,
    config: renderConfig,
    includeToc: false,
    autoTypesetMath: false,
    mathJaxScriptSource: 'mathjax-placeholder.js',
  });
  const body = rendered.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (body === undefined) throw new Error(`Unable to extract rendered body for ${document.sourceRelative}`);
  const fences = extractCodeFences(rewritten);
  if (!fences.length) return body.trim();

  const blocks = await Promise.all(fences.map((fence, i) => renderCodeBlock(fence, i+1, fences.length)));
  let index = 0;
  const html = body.trim().replace(/<pre\b[^>]*class="[^"]*shiki[^"]*"[^>]*>[\s\S]*?<\/pre>/gi, () => blocks[index++]);
  if (index !== blocks.length) throw new Error(`Code block count mismatch: ${document.sourceRelative}`);
  return html;
}

function extractRenderedSections(
  document: TemplateDocument,
  renderedBody: string
): RenderedSection[] {
  if (document.kind !== 'document' || !document.sections.length) return [];
  const ids = [...renderedBody.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>/gi)].map(
    (match) => match[1]
  );
  if (ids.length !== document.sections.length) {
    throw new Error(
      `Rendered ${ids.length} second-level headings, but ${document.sourceRelative} contains ${document.sections.length}.`
    );
  }
  return document.sections.map((section, index) => ({ ...section, id: ids[index] }));
}

async function loadDocuments(): Promise<{
  templateIndex: TemplateDocument;
  categories: CategoryRecord[];
  documents: TemplateDocument[];
}> {
  const templateIndexMarkdown = await fs.readFile(path.join(templateRoot, 'README.md'), 'utf8');
  const templateIndex: TemplateDocument = {
    sourceRelative: '模板/README.md',
    outputRelative: '模板/index.html',
    title: extractTitle(templateIndexMarkdown, '算法竞赛模板总目录'),
    markdown: templateIndexMarkdown,
    kind: 'template-index',
    purpose: '按分类浏览全部算法竞赛模板',
    complexity: '',
    sections: extractSecondLevelHeadings(templateIndexMarkdown),
  };

  const categories: CategoryRecord[] = [];
  const documents: TemplateDocument[] = [];

  for (const directory of categoryDirectories) {
    const absoluteDirectory = path.join(templateRoot, directory);
    const indexMarkdown = await fs.readFile(path.join(absoluteDirectory, 'README.md'), 'utf8');
    const title = extractTitle(indexMarkdown, directory.replace(/^\d+(?:\.\d+)*-/, ''));
    const index: TemplateDocument = {
      sourceRelative: `模板/${directory}/README.md`,
      outputRelative: `模板/${directory}/index.html`,
      title,
      categoryDirectory: directory,
      categoryTitle: title,
      markdown: indexMarkdown,
      kind: 'category',
      purpose: categoryDescriptions[directory],
      complexity: '',
      sections: extractSecondLevelHeadings(indexMarkdown),
    };
    const names = (await fs.readdir(absoluteDirectory))
      .filter((name) => name.toLowerCase().endsWith('.md') && name !== 'README.md')
      .sort((left, right) => left.localeCompare(right, 'zh-CN', { numeric: true }));
    const categoryDocuments: TemplateDocument[] = [];

    for (const name of names) {
      const markdown = await fs.readFile(path.join(absoluteDirectory, name), 'utf8');
      const document: TemplateDocument = {
        sourceRelative: `模板/${directory}/${name}`,
        outputRelative: `模板/${directory}/${name.replace(/\.md$/i, '.html')}`,
        title: extractTitle(markdown, path.parse(name).name),
        categoryDirectory: directory,
        categoryTitle: title,
        markdown,
        kind: 'document',
        purpose: extractCallout(markdown, '用途'),
        complexity: extractCallout(markdown, '复杂度'),
        sections: extractSecondLevelHeadings(markdown),
      };
      categoryDocuments.push(document);
      documents.push(document);
    }
    categories.push({ directory, title, index, documents: categoryDocuments });
  }

  return { templateIndex, categories, documents };
}

function indentCode(code: string, spaces = 4): string {
  const prefix = ' '.repeat(spaces);
  return code
    .trim()
    .split('\n')
    .map((line) => (line ? `${prefix}${line}` : ''))
    .join('\n');
}

function requireFence(markdownBySource: Map<string, string>, source: string, index = 0): string {
  const markdown = markdownBySource.get(source);
  if (!markdown) throw new Error(`Poly bundle source is missing: ${source}`);
  const fences = extractCodeFences(markdown);
  const fence = fences[index];
  if (!fence) throw new Error(`Poly bundle code block ${index + 1} is missing: ${source}`);
  return fence.code.trim();
}

function requireReplacement(code: string, search: string | RegExp, replacement: string, label: string): string {
  const updated = code.replace(search, replacement);
  if (updated === code) throw new Error(`Poly bundle transform did not match: ${label}`);
  return updated;
}

function buildPolyBundle(allDocuments: TemplateDocument[]): string {
  const markdownBySource = new Map(allDocuments.map((document) => [document.sourceRelative, document.markdown]));
  const combinationSource = '模板/01-数论/01-组合数与O1逆元.md';
  const cipollaSource = '模板/01-数论/06-二次剩余-Cipolla.md';

  let combination = requireFence(markdownBySource, combinationSource);
  combination = requireReplacement(
    combination,
    /^const int mod = 998244353, N = 1e6;\s*/,
    '',
    'remove duplicate mod and N'
  );

  let cipolla = requireFence(markdownBySource, cipollaSource);
  cipolla = requireReplacement(cipolla, /^mt19937_64 rng\(time\(0\)\);\s*/, '', 'remove duplicate rng');
  cipolla = requireReplacement(cipolla, /^int mod;\s*/m, '', 'remove duplicate mod declaration');

  const densePowerSource = '模板/06-多项式/16-多项式快速幂.md';
  const densePower = requireFence(markdownBySource, densePowerSource, 0);
  const sparseCore = requireFence(markdownBySource, densePowerSource, 1);
  let sparsePower = requireReplacement(
    densePower,
    'vector<int> qpow(vector<int> f, const string &k)',
    'vector<int> qpow2(vector<int> f, const string &k)',
    'rename sparse polynomial power'
  );
  sparsePower = requireReplacement(
    sparsePower,
    /    f = ln\(f\);\s*for \(auto &x : f\) x = x\*km%mod;\s*f = exp\(f\);/,
    sparseCore.split('\n').map((line) => `    ${line}`).join('\n'),
    'replace dense ln/exp with sparse recurrence'
  );

  const expSource = '模板/06-多项式/14-多项式对数与指数.md';
  const expCommon = requireFence(markdownBySource, expSource, 0);
  const expFast = requireFence(markdownBySource, expSource, 2);

  const sources: Array<[string, number?]> = [
    ['模板/06-多项式/04-NTT-卡常版.md'],
    ['模板/06-多项式/12-多项式加法减法.md', 0],
    ['模板/06-多项式/12-多项式加法减法.md', 1],
    ['模板/06-多项式/10-多项式乘法逆.md'],
    ['模板/06-多项式/11-稀疏多项式除法.md'],
    ['模板/06-多项式/13-多项式整除与取模.md'],
    ['模板/06-多项式/13.1-多项式最大公因式.md', 0],
    ['模板/06-多项式/13.1-多项式最大公因式.md', 1],
    ['模板/06-多项式/19-分式第k项.md'],
  ];
  const laterSources: Array<[string, number?]> = [
    ['模板/06-多项式/15-多项式平方根.md'],
    ['模板/06-多项式/21-点值平移.md'],
    ['模板/06-多项式/06-二元NTT.md'],
    ['模板/06-多项式/07-二元多项式卷积.md'],
    ['模板/06-多项式/24-Power-Projection-卡常版.md'],
    ['模板/06-多项式/25-最短递推式.md', 0],
    ['模板/06-多项式/25-最短递推式.md', 1],
  ];

  const parts = [
    combination,
    'const int G = 3, Gi = inv(G);',
    ...sources.map(([source, index]) => requireFence(markdownBySource, source, index ?? 0)),
    expCommon,
    expFast,
    cipolla,
    requireFence(markdownBySource, '模板/06-多项式/15-多项式平方根.md'),
    densePower,
    sparsePower,
    ...laterSources.slice(1).map(([source, index]) => requireFence(markdownBySource, source, index ?? 0)),
  ];

  const bundle = [
    'mt19937_64 rng(time(0));',
    'const int mod = 998244353, N = 1e6;',
    '',
    'namespace Poly {',
    parts.map((part) => indentCode(part)).join('\n\n'),
    '}',
    'using namespace Poly;',
    '',
  ].join('\n');

  const requiredSymbols = [
    'namespace Poly',
    'void ntt(',
    'vector<int> inv(',
    'vector<int> exp(',
    'vector<int> qpow2(',
    'void trim(',
    'array<vector<int>, 4> halfGcd(',
    'vector<int> gcd(',
    'int divAt(',
    'vector<int> powerProjection(',
    'vector<int> berlekampMassey(',
    'vector<int> berlekampMasseyFast(',
    'using namespace Poly;',
  ];
  for (const symbol of requiredSymbols) {
    if (!bundle.includes(symbol)) throw new Error(`Poly bundle is missing required symbol: ${symbol}`);
  }
  if (/\bvoid solve\s*\(/.test(bundle) || /#include\b/.test(bundle) || /\bmain\s*\(/.test(bundle)) {
    throw new Error('Poly bundle unexpectedly contains include, solve, or main.');
  }
  return bundle;
}

const symbols = {
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  moon: '<path d="M20.5 14.4A9 9 0 0 1 9.6 3.5a9 9 0 1 0 10.9 10.9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3m-12-3h12v7H6zM17 11h1"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
  up: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  hash: '<path d="M10 3 6 21M18 3l-4 18M4 9h17M3 15h17"/>',
  triangle: '<path d="m5 17 5.5-11M13 6l6 11M6 19h12"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="19" r="2"/><circle cx="12" cy="4" r="2"/>',
  tree: '<path d="M12 8v4m-7 4v-4h14v4"/><rect x="9" y="2" width="6" height="6" rx="1.4"/><rect x="2" y="16" width="6" height="6" rx="1.4"/><rect x="16" y="16" width="6" height="6" rx="1.4"/>',
  graph: '<path d="m6 7 4 10M7 5l10 3M7 18l10-8M7 17l11 2"/><circle cx="5" cy="5" r="2.3"/><circle cx="19" cy="8.5" r="2.3"/><circle cx="5" cy="18" r="2.3"/><circle cx="20" cy="19" r="2.3"/>',
  wave: '<path d="M2 12c4-22 14 22 20 0M2 16c5 0 5-8 10-8s5 8 10 8"/>',
  text: '<path d="M3 8V5h18v3M12 5v14M8 19h8"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18"/>',
};

function icon(name: keyof typeof symbols): string {
  return `<svg class="icon icon-${name}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name]}</svg>`;
}

function renderHeader(outputRelative: string): string {
  const home = relativeHref(outputRelative, 'index.html');
  const index = relativeHref(outputRelative, '模板/index.html');
  const pdf = `${outputRootHref(outputRelative)}../pdf/算法竞赛模板-打印版.pdf`;
  return [
    '<header class="site-header"><div class="site-header-inner">',
    `  <a class="site-brand" href="${escapeAttribute(home)}"><span class="stripes" aria-hidden="true"></span>CirnoNine</a>`,
    `  <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-sidebar">${icon('list')}目录</button>`,
    `  <a class="index-link" href="${escapeAttribute(index)}">完整目录</a>`,
    '  <div class="header-actions">',
    `    <button class="search-open" type="button" aria-haspopup="dialog" aria-label="搜索模板">${icon('search')}<span>搜索模板或接口</span><kbd>/</kbd></button>`,
    `    <a class="print-link" href="${escapeAttribute(pdf)}" aria-label="打开 PDF 打印版" title="打开 PDF 打印版">${icon('print')}<span>打印版</span></a>`,
    `    <button class="theme-toggle" type="button" aria-label="切换配色">${icon('moon')}${icon('sun')}</button>`,
    '  </div>',
    '</div></header>',
  ].join('\n');
}

function renderSidebar(
  outputRelative: string,
  categories: CategoryRecord[],
  activeOutput?: string,
  activeSections: RenderedSection[] = []
): string {
  const groups = categories.map((category, index) => {
    const isCurrent = activeOutput?.includes(`/模板/${category.directory}/`) || activeOutput?.startsWith(`模板/${category.directory}/`);
    const listId = `sidebar-category-${index + 1}`;
    const items = category.documents.map((document) => {
      const isActive = document.outputRelative === activeOutput;
      const active = isActive ? ' aria-current="page" class="active"' : '';
      const sections = isActive && activeSections.length
        ? [
            `<ol class="sidebar-document-sections" aria-label="${escapeAttribute(document.title)}小标题">`,
            ...activeSections.map(
              (section) => `<li><a href="#${escapeAttribute(section.id)}">${escapeHtml(section.title)}</a></li>`
            ),
            '</ol>',
          ].join('\n')
        : '';
      return `<li class="sidebar-document-item"><a${active} href="${escapeAttribute(relativeHref(outputRelative, document.outputRelative))}">${escapeHtml(document.title)}</a>${sections}</li>`;
    }).join('\n');
    return [
      '<section class="sidebar-group">',
      '  <div class="sidebar-group-header">',
      `    <a class="sidebar-category-link" href="${escapeAttribute(relativeHref(outputRelative, category.index.outputRelative))}"${category.index.outputRelative === activeOutput ? ' aria-current="page"' : ''}><span>${escapeHtml(category.title)}</span><small>${category.documents.length}</small></a>`,
      `    <button class="sidebar-group-toggle" type="button" aria-label="展开或收起${escapeAttribute(category.title)}" aria-expanded="${isCurrent ? 'true' : 'false'}" aria-controls="${listId}">${icon('down')}</button>`,
      '  </div>',
      `  <ol id="${listId}"${isCurrent ? '' : ' hidden'}>${items}</ol>`,
      '</section>',
    ].join('\n');
  }).join('\n');

  return [
    '<aside class="site-sidebar" id="site-sidebar" aria-label="模板目录">',
    '  <div class="sidebar-scroll">',
    `    <a class="sidebar-index" href="${escapeAttribute(relativeHref(outputRelative, '模板/index.html'))}">全部分类</a>`,
    groups,
    '  </div>',
    '</aside>',
    '<button class="sidebar-backdrop" type="button" aria-label="关闭目录"></button>',
  ].join('\n');
}

function renderSearchDialog(): string {
  return [
    '<dialog class="search-dialog" aria-label="搜索模板">',
    '  <div class="search-panel">',
    `    <div class="search-field">${icon('search')}`,
    '      <input id="site-search" type="search" aria-label="搜索算法、小节或接口" autocomplete="off" spellcheck="false" placeholder="搜索算法、小节或接口" autofocus>',
    '      <button class="search-close" aria-label="关闭搜索" type="button">Esc</button>',
    '    </div>',
    '    <div class="search-results" aria-live="polite"></div>',
    '    <div class="search-tips"><span>↑ ↓ 选择</span><span>Enter 打开</span><span>Esc 关闭</span></div>',
    '  </div>',
    '</dialog>',
  ].join('\n');
}

// 从已有说明表的第一列提取接口，搜索后直接定位到该行。
function indexInterfaces(body: string, targets: RenderedSection[]): string {
  return body.replace(/<tr>\s*<td\b[^>]*>([\s\S]*?)<\/td>/g, (row, cell: string) => {
    const names = [...cell.matchAll(/<code>([^<]+)<\/code>/g)].map((m) => m[1])
      .filter((s) => /[A-Za-z_]/.test(s));
    if (!names.length) return row;
    const id = `api-${targets.length+1}`;
    const title = names.join(' / ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    targets.push({ id, title });
    return row.replace('<tr>', `<tr id="${id}">`);
  });
}

function renderBreadcrumbs(document: TemplateDocument): string {
  const items = [
    `<a href="${escapeAttribute(relativeHref(document.outputRelative, 'index.html'))}">主页</a>`,
    `<a href="${escapeAttribute(relativeHref(document.outputRelative, '模板/index.html'))}">模板</a>`,
  ];
  if (document.categoryDirectory && document.kind === 'document') {
    items.push(
      `<a href="${escapeAttribute(relativeHref(document.outputRelative, `模板/${document.categoryDirectory}/index.html`))}">${escapeHtml(document.categoryTitle ?? '')}</a>`
    );
  }
  items.push(`<span aria-current="page">${escapeHtml(document.title)}</span>`);
  const jump = document.kind === 'document' && extractCodeFences(document.markdown).length
    ? `<a class="jump-code" href="#code-1">${icon('code')}看代码</a>` : '';
  return `<nav class="breadcrumbs" aria-label="面包屑">${items.join('<span aria-hidden="true">/</span>')}${jump}</nav>`;
}

function renderPager(document: TemplateDocument, orderedDocuments: TemplateDocument[]): string {
  if (document.kind !== 'document') return '';
  const index = orderedDocuments.findIndex((item) => item.outputRelative === document.outputRelative);
  if (index < 0) return '';
  const previous = orderedDocuments[index - 1];
  const next = orderedDocuments[index + 1];
  return [
    '<nav class="document-pager" aria-label="相邻模板">',
    previous
      ? `<a class="pager-previous" href="${escapeAttribute(relativeHref(document.outputRelative, previous.outputRelative))}"><span>上一篇</span><strong>${escapeHtml(previous.title)}</strong></a>`
      : '<span></span>',
    next
      ? `<a class="pager-next" href="${escapeAttribute(relativeHref(document.outputRelative, next.outputRelative))}"><span>下一篇</span><strong>${escapeHtml(next.title)}</strong></a>`
      : '<span></span>',
    '</nav>',
  ].join('\n');
}

function renderPolyBundlePanel(bundle: string): string {
  const lineCount = bundle.trimEnd().split('\n').length;
  return [
    '<section class="poly-bundle-panel" aria-labelledby="poly-bundle-title">',
    '  <div>',
    '    <h2 id="poly-bundle-title">Poly 一键封装</h2>',
    `    <p>按依赖顺序组合当前模板中的可复用实现，共 ${lineCount} 行。适合直接粘贴到比赛骨架之后。</p>`,
    '    <p class="poly-bundle-status" aria-live="polite">使用卡常 NTT 与当前已修订实现。</p>',
    '  </div>',
    '  <button class="primary-button copy-poly-button" type="button">复制 Poly 封装</button>',
    `  <textarea class="poly-bundle-source" tabindex="-1" aria-hidden="true">${escapeHtml(bundle)}</textarea>`,
    '</section>',
  ].join('\n');
}

type SitePage = {
  title: string;
  outputRelative: string;
  content: string;
  categories: CategoryRecord[];
  activeOutput?: string;
  activeSections?: RenderedSection[];
  description: string;
  home?: boolean;
};

function renderSiteShell(input: SitePage, versions: Map<string, string>): string {
  const rootHref = outputRootHref(input.outputRelative);
  const asset = (name: string) => `${rootHref}assets/${name}?v=${versions.get(name)}`;
  const layout = input.home
    ? `<main class="home-main">${input.content}</main>`
    : [
        '<div class="site-layout">',
        renderSidebar(
          input.outputRelative,
          input.categories,
          input.activeOutput,
          input.activeSections
        ),
        '  <main class="content-main">',
        input.content,
        '    <footer class="site-footer"><span>CirnoNine</span><span>面向 ICPC、CCPC 与日常训练</span></footer>',
        '  </main>',
        '</div>',
      ].join('\n');

  const html = [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <meta name="color-scheme" content="light dark">',
    `  <meta name="description" content="${escapeAttribute(input.description)}">`,
    `  <title>${escapeHtml(input.title)} | 算法竞赛模板</title>`,
    '  <script>(()=>{let t;try{t=localStorage.getItem("algorithm-template-theme")}catch{}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})();</script>',
    `  <link rel="stylesheet" href="${escapeAttribute(asset('site.css'))}">`,
    '  <script>window.MathJax={tex:{inlineMath:[["\\\\(","\\\\)"]],displayMath:[["\\\\[","\\\\]"]],processEscapes:true,packages:{"[+]":["ams","mathtools"]}},svg:{fontCache:"none"},startup:{typeset:true}};</script>',
    `  <script defer src="${escapeAttribute(asset('mathjax.js'))}"></script>`,
    `  <script defer src="${escapeAttribute(asset('search-index.js'))}"></script>`,
    `  <script defer src="${escapeAttribute(asset('site.js'))}"></script>`,
    '</head>',
    `<body data-root="${escapeAttribute(rootHref)}"${input.home ? ' class="home-page"' : ''}>`,
    renderHeader(input.outputRelative),
    layout,
    `<button type="button" class="back-top" title="返回顶部" aria-label="返回顶部" hidden>${icon('up')}</button>`,
    renderSearchDialog(),
    '</body>',
    '</html>',
  ].join('\n');

  return html;
}

function renderHomepage(categories: CategoryRecord[], codePreview: string, art: string): string {
  const shortcuts = [[1,4,10], [1,4,7], [2,6,8], [1,2], [4,5,8], [3,4,5], [1,2,5]];
  const icons = ['hash', 'triangle', 'tree', 'text', 'graph', 'wave', 'code'] as const;
  const abbreviations: Record<string, string> = {
    '组合数与 O(1) 逆元': '组合数',
    'EXGCD 与 EXCRT': 'EXCRT',
    'Delaunay 三角剖分': 'Delaunay',
    'Pollard–Rho 质因数分解': 'Pollard–Rho',
    'MTT 任意模卷积': 'MTT',
    'i128 输入输出与常用函数重载': 'i128',
    'Python math 库常用函数': 'Python math',
  };
  const count = categories.reduce((sum, category) => sum+category.documents.length, 0);
  const link = (item: TemplateDocument) => escapeAttribute(relativeHref('index.html', item.outputRelative));
  const cards = categories.map((category, i) => {
    const links = shortcuts[i].map((n) => category.documents[n-1]).filter(Boolean);
    return [
      '<section class="home-category">',
      `  <a class="category-title" href="${link(category.index)}">${icon(icons[i])}<strong>${escapeHtml(category.title)}</strong><small>${category.documents.length}</small>${icon('arrow')}</a>`,
      '  <div class="category-shortcuts">',
      ...links.map((item) => `    <a href="${link(item)}" title="${escapeAttribute(item.title)}">${escapeHtml(abbreviations[item.title] ?? item.title)}</a>`),
      '  </div>',
      '</section>',
    ].join('\n');
  }).join('\n');
  return [
    '<section class="home-hero">',
    '  <div class="hero-copy">',
    '    <p class="eyebrow">ICPC / CCPC</p>',
    '    <h1>算法竞赛模板</h1>',
    `    <button class="search-open" type="button" aria-haspopup="dialog">${icon('search')}<span>搜索算法、小节或接口</span><kbd>Ctrl K</kbd></button>`,
    '    <div class="quick-links">',
    `      <a href="#org">${icon('code')}比赛骨架</a>`,
    `      <a href="./模板/06-多项式/index.html#poly-bundle-title">${icon('wave')}Poly 一键封装</a>`,
    '    </div>',
    '  </div>',
    `  <div class="hero-art">${art}</div>`,
    '</section>',
    '<section class="home-categories">',
    `  <h2>分类速查<span>${count} 份模板</span><a href="./模板/index.html">完整目录 ${icon('arrow')}</a></h2>`,
    `  <div class="category-grid">${cards}</div>`,
    '</section>',
    '<section class="home-code-preview" id="org">',
    '  <h2>比赛骨架<span>org.cpp</span></h2>',
    codePreview,
    '</section>',
    '<footer class="site-footer"><span>CirnoNine</span><span>ICPC / CCPC</span></footer>',
  ].join('\n');
}

async function writeFile(relativePath: string, content: string | Buffer): Promise<void> {
  const target = path.join(outputRoot, relativePath.replace(/\//g, path.sep));
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content);
}

async function main(): Promise<void> {
  const resolvedOutput = path.resolve(outputRoot);
  const resolvedWorkspace = path.resolve(workspaceRoot);
  if (!resolvedOutput.startsWith(`${resolvedWorkspace}${path.sep}`)) {
    throw new Error(`HTML output must stay inside the workspace: ${resolvedOutput}`);
  }

  const { templateIndex, categories, documents } = await loadDocuments();
  if (documents.length !== 73) throw new Error(`Expected 73 template documents, found ${documents.length}.`);
  const allRenderable = [templateIndex, ...categories.map((category) => category.index), ...documents];
  const sourceOutputMap = new Map(allRenderable.map((document) => [document.sourceRelative, document.outputRelative]));
  const polyBundle = buildPolyBundle(allRenderable);

  await fs.rm(outputRoot, { recursive: true, force: true });
  await fs.mkdir(path.join(outputRoot, 'assets'), { recursive: true });
  await fs.copyFile(path.join(workspaceRoot, '网页.css'), path.join(outputRoot, 'assets', 'site.css'));
  await fs.copyFile(path.join(workspaceRoot, '网页.js'), path.join(outputRoot, 'assets', 'site.js'));
  await fs.copyFile(
    path.join(markdown2pdfRoot, 'node_modules', 'mathjax-full', 'es5', 'tex-svg-full.js'),
    path.join(outputRoot, 'assets', 'mathjax.js')
  );
  await writeFile('assets/poly-bundle.cpp', polyBundle);

  const pages: SitePage[] = [];
  const searchIndex = [];

  for (const document of allRenderable) {
    let renderedBody = await renderMarkdownBody(document, sourceOutputMap);
    if (document.kind === 'category' && document.categoryDirectory === '06-多项式') {
      renderedBody = `${renderPolyBundlePanel(polyBundle)}\n${renderedBody}`;
    }
    const activeSections = extractRenderedSections(document, renderedBody);
    if (document.kind === 'document') {
      const targets = [...activeSections];
      renderedBody = indexInterfaces(renderedBody, targets);
      searchIndex.push({
        title: document.title, category: document.categoryTitle,
        purpose: document.purpose, complexity: document.complexity,
        path: document.outputRelative, targets,
      });
    }
    renderedBody = renderedBody.replace(/<table>[\s\S]*?<\/table>/g,
      (table) => `<div class="table-scroll">${table}</div>`);
    const pageContent = [
      renderBreadcrumbs(document),
      `<article class="markdown-body">${renderedBody}</article>`,
      renderPager(document, documents),
    ].join('\n');
    pages.push({
      title: document.title,
      outputRelative: document.outputRelative,
      content: pageContent,
      categories,
      activeOutput: document.outputRelative,
      activeSections,
      description: document.purpose || `${document.title}算法竞赛模板`,
    });
  }

  await writeFile(
    'assets/search-index.js',
    `window.SEARCH_INDEX=${JSON.stringify(searchIndex).replace(/</g, '\\u003c')};\n`
  );
  const art = await fs.readFile(path.join(workspaceRoot, 'contest-art.svg'), 'utf8');
  const org = (await fs.readFile(path.join(workspaceRoot, 'org.cpp'), 'utf8')).trimEnd();
  const previewDocument: TemplateDocument = {
    sourceRelative: 'org.cpp',
    outputRelative: 'index.html',
    title: 'org.cpp',
    markdown: `\`\`\`cpp\n${org}\n\`\`\``,
    kind: 'document',
    purpose: '比赛基础骨架',
    complexity: '',
    sections: [],
  };
  const preview = await renderMarkdownBody(previewDocument, sourceOutputMap);
  pages.push({
    title: '主页',
    outputRelative: 'index.html',
    content: renderHomepage(categories, preview, art),
    categories,
    description: '面向 ICPC、CCPC 与日常训练的中文算法竞赛模板，支持离线检索与代码复制。',
    home: true,
  });
  const versions = new Map<string, string>();
  for (const name of ['site.css', 'site.js', 'mathjax.js', 'search-index.js']) {
    const data = await fs.readFile(path.join(outputRoot, 'assets', name));
    versions.set(name, createHash('sha256').update(data).digest('hex').slice(0, 12));
  }
  for (const page of pages) {
    await writeFile(page.outputRelative, renderSiteShell(page, versions));
  }

  const htmlFiles = (await fs.readdir(outputRoot, { recursive: true }))
    .filter((name) => typeof name === 'string' && name.toLowerCase().endsWith('.html'));
  if (htmlFiles.length !== 82) {
    throw new Error(`Expected 82 HTML pages, generated ${htmlFiles.length}.`);
  }

  process.stdout.write(JSON.stringify({
    outputRoot,
    pages: htmlFiles.length,
    sourceDocuments: documents.length,
    polyBundleLines: polyBundle.trimEnd().split('\n').length,
  }, null, 2));
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});
