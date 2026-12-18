// `npm run docs:emit`: reads the kit's public API from its source with the TypeScript compiler API,
// and the showcase's examples (`*.example.ts` under projects/showcase/src/app/examples/<topic>/)
// with their own source as snippets, and writes both into the showcase as typed modules
// (`DocsEntry` and `DocsExample`, the schema in projects/showcase/src/app/docs/model.ts): one per
// entry point in generated/api, one per topic in generated/examples. The modules are committed, as
// tokens.generated.css is, so a change to the public API or to an example shows in review as a
// diff, and a fresh checkout needs no pre-step.
//   --check  writes nothing; exits 1 while a module is stale, missing or extra, or while a public
//            part or its own input, model or output has no doc, or an example has a problem (a
//            caption naming a name the kit does not export is one)
//            (tools/docs-emit.test.mjs, which `npm run test:tools` and CI run, checks the same)
//   --watch  writes, then writes again on every change to the kit's source or the examples
//            (`npm start` writes once; run this in a second terminal to keep the docs live while
//            editing)
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  watch,
  writeFileSync,
} from 'node:fs';
import { dirname, join, posix as pathPosix, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  GENERATED_HEADER,
  KIT_PACKAGE,
  KIT_VERSION_OUTPUT,
  renderKitVersion as renderKitVersionOf,
} from './kit-version.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LIBRARY = 'projects/neat-ui';
export const OUTPUT_DIR = 'projects/showcase/src/app/docs/generated/api';
const SHOWCASE_APP = 'projects/showcase/src/app';
export const EXAMPLES_DIR = `${SHOWCASE_APP}/examples`;
export const EXAMPLES_OUTPUT_DIR = `${SHOWCASE_APP}/docs/generated/examples`;
const HEADER = GENERATED_HEADER;

/** Tags a doc comment may carry; any other is a problem, since its text would be lost. */
const TAGS = new Set(['deprecated', 'internal', 'input', 'output']);
/** Transforms the panel words itself ("an attribute alone means true"), with no `accepts`. */
const ATTRIBUTE_TRANSFORMS = new Set(['booleanAttribute', 'numberAttribute']);
/** Angular calls these; an app never does. `ngTemplateContextGuard` is read as the context. */
const HOOKS = new Set([
  'ngOnInit',
  'ngOnChanges',
  'ngDoCheck',
  'ngAfterContentInit',
  'ngAfterContentChecked',
  'ngAfterViewInit',
  'ngAfterViewChecked',
  'ngOnDestroy',
  'ngTemplateContextGuard',
]);
const TYPE_TEXT =
  ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

const importPath = (entry) =>
  entry === 'primary' ? '@sima-palette/ui' : `@sima-palette/ui/${entry}`;
/** Source text on one line: a parameter or type that wraps reads the same unwrapped. */
const oneLine = (text) => text.replace(/\s*\n\s*/g, ' ');
/** A code-point order, so the output does not depend on the machine's locale. */
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a, b) => byCodePoint(a.name, b.name);
/**
 * The showcase's own shell is the one source that is no example file: `app.ts`, read as one more
 * example of the `shell` topic (a topic with an examples folder, which may come later than this).
 * It is code only, as the page already sits in it, and has no folder to import from.
 */
export const SHELL_EXTRA = {
  topic: 'shell',
  /** Under the showcase's app folder. */
  file: 'app.ts',
  id: 'app',
  title: "The showcase's shell",
};
/** A path with `/` as its separator on every platform. */
const posix = (path) => path.split(sep).join('/');

/**
 * A problem at `node`: its file (relative to `root`, with `/`), its line and the message. The line
 * is that of the node's name where it has one, which is where an editor should land.
 */
function problemAt(root, node, message) {
  const file = node.getSourceFile();
  const at = (node.name ?? node).getStart();
  const line = file.getLineAndCharacterOfPosition(at).line + 1;
  return { file: posix(relative(root, file.fileName)), line, message };
}

/** Problems as `file:line: message`, sorted by file and line. */
const formatProblems = (problems) =>
  problems
    .toSorted((a, b) => byCodePoint(a.file, b.file) || a.line - b.line)
    .map(({ file, line, message }) => `${file}:${line}: ${message}`);

/** `primary`, then the secondary entries: the folders beside `src` with an ng-package.json. */
function entryNames(root) {
  const library = join(root, LIBRARY);
  const secondaries = readdirSync(library, { withFileTypes: true })
    .filter((dir) => dir.isDirectory() && existsSync(join(library, dir.name, 'ng-package.json')))
    .map((dir) => dir.name)
    .sort();
  return ['primary', ...secondaries];
}

/** One program over the library's tsconfig: the root tsconfig's paths make it the whole kit. */
function createProgram(root) {
  const configFile = join(root, LIBRARY, 'tsconfig.lib.json');
  const config = ts.getParsedCommandLineOfConfigFile(
    configFile,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    },
  );
  return ts.createProgram({
    rootNames: config.fileNames,
    options: { ...config.options, noEmit: true },
  });
}

// --- doc comments --------------------------------------------------------------------------------

/**
 * The doc comment right above `node`, from its raw text: its body lines and its tags. Not from
 * TypeScript's JSDoc parse, which starts a tag at any line-leading `@` and so cuts a comment short
 * at an Angular `@if` or `@for` inside a fenced example. Here a tag starts only outside a fence.
 * A tag on the line of the opening slash-star-star (a one-line comment) starts that line once it
 * is trimmed; later lines keep their indent, so an indented `@` stays prose.
 */
function rawDoc(node) {
  const comment = ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc).at(-1);
  if (!comment) return { body: [], tags: [] };
  const text = comment.getSourceFile().text.slice(comment.getStart(), comment.end);
  const lines = text
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((line, i) => (i === 0 ? line.trim() : line.replace(/^\s*\* ?/, '')));
  const body = [];
  const tags = [];
  let fenced = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    const tag = !fenced && line.match(/^@(\w+)\s*(.*)$/);
    if (tag) tags.push({ name: tag[1], lines: [tag[2]] });
    else if (tags.length) tags.at(-1).lines.push(line);
    else body.push(line);
  }
  return { body, tags };
}

/**
 * Running text as spans: code spans, and `**` strong text around either. A code span that is
 * exactly a public name, or `Name.member`, is a reference. Unbalanced `**` stays as written.
 */
function spansOf(text, publicNames) {
  const pieces = text.split(/(`[^`]+`)/);
  const marks =
    pieces
      .filter((_, i) => i % 2 === 0)
      .join('')
      .split('**').length - 1;
  const spans = [];
  let strong = false;
  const push = (span) => {
    if (strong) span.strong = true;
    const last = spans.at(-1);
    if (span.kind === 'text' && last?.kind === 'text' && !last.strong === !span.strong) {
      last.text += span.text;
    } else spans.push(span);
  };
  pieces.forEach((piece, i) => {
    if (i % 2) {
      const code = piece.slice(1, -1);
      const [, name, member] = code.match(/^([\w$ɵ]+)(?:\.([\w$]+))?$/) ?? [];
      if (name && publicNames.has(name)) {
        push({ kind: 'ref', text: code, name, ...(member && { member }) });
      } else push({ kind: 'code', text: code });
      return;
    }
    const runs = marks && marks % 2 === 0 ? piece.split('**') : [piece];
    runs.forEach((run, j) => {
      if (j) strong = !strong;
      if (run) push({ kind: 'text', text: run });
    });
  });
  return spans;
}

/**
 * The Markdown subset the kit's doc comments use, as blocks: paragraphs (blank-line separated,
 * lines joined), fenced code with its language, and one level of `-` lists whose items run on
 * over the lines below them.
 */
function blocksOf(lines, publicNames) {
  const blocks = [];
  let paragraph = null;
  let list = null;
  const close = () => {
    if (paragraph) {
      blocks.push({ kind: 'paragraph', spans: spansOf(paragraph.join(' '), publicNames) });
    }
    if (list) {
      const items = list.map((item) => spansOf(item.join(' '), publicNames));
      blocks.push({ kind: 'list', items });
    }
    paragraph = list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^(\s*)```(\w*)\s*$/);
    if (fence) {
      close();
      const indent = fence[1].length;
      const code = [];
      for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i++) {
        const own = lines[i].length - lines[i].trimStart().length;
        code.push(lines[i].slice(Math.min(indent, own)));
      }
      blocks.push({ kind: 'code', ...(fence[2] && { language: fence[2] }), code: code.join('\n') });
      continue;
    }
    if (!line.trim()) {
      close();
      continue;
    }
    const item = line.match(/^\s{0,3}- (.*)$/);
    if (item) {
      if (paragraph) close();
      (list ??= []).push([item[1].trim()]);
    } else if (list) list.at(-1).push(line.trim());
    else (paragraph ??= []).push(line.trim());
  }
  close();
  return blocks;
}

/**
 * What `blocks` may name of the kit's code: every code span (references included), and every word
 * of running text shaped like an identifier (`TONE_CLASSES`, `packTiles`), which a plain word
 * (`along`) is not.
 */
function mentions(blocks) {
  const spans = blocks.flatMap((block) =>
    block.kind === 'paragraph' ? block.spans : block.kind === 'list' ? block.items.flat() : [],
  );
  return spans.flatMap((span) =>
    span.kind === 'text'
      ? span.text.split(/[^\w$ɵ]+/).filter((word) => /_|[a-z][A-Z]/.test(word))
      : [span.text],
  );
}

/**
 * The kit identifiers `blocks` names, as `{ code, name }`: the code as written (`Name.member`) and
 * the name in it, for those the kit declares anywhere (`declared`).
 */
function kitMentions(blocks, declared) {
  const found = [];
  for (const code of new Set(mentions(blocks))) {
    const name = code.match(/^([\w$ɵ]+)(?:\.[\w$]+)?$/)?.[1];
    if (name && declared.has(name)) found.push({ code, name });
  }
  return found;
}

/**
 * Whether a kit name the docs mention is one they must not: declared by the kit but exported by no
 * entry (a `ɵ` name is never exported), and no member of a public part either (a note's `along`).
 * One rule for the doc comments of parts and for the captions of examples.
 */
const isHidden = (name, { public: exported, members }) => !exported.has(name) && !members.has(name);

/** The problem text for a doc of `owner` that names `code`. */
const hiddenMention = (owner, code) => `${owner} mentions \`${code}\`, which is not public`;

/** The names the members of `parts` are bound or called by. */
function memberNames(parts) {
  const groups = ['inputs', 'models', 'outputs', 'context', 'properties', 'methods', 'members'];
  return parts.flatMap((part) =>
    groups.flatMap((group) => part[group] ?? []).flatMap((m) => [m.name, m.property ?? []]),
  );
}

/** The `//` comment lines right above `statement`: why a re-export is there. */
function lineCommentAbove(statement) {
  const text = statement.getSourceFile().text;
  const ranges = ts.getLeadingCommentRanges(text, statement.getFullStart()) ?? [];
  const run = [];
  for (const range of ranges) {
    if (range.kind === ts.SyntaxKind.SingleLineCommentTrivia) run.push(range);
    else run.length = 0;
  }
  return run.map((range) => text.slice(range.pos, range.end).replace(/^\/\/ ?/, ''));
}

// --- decorators and types ------------------------------------------------------------------------

const literal = (expression) =>
  expression && ts.isStringLiteralLike(expression) ? expression.text : undefined;

/** The initializer of `key` in an object literal, if it has one. */
function property(object, key) {
  if (!object || !ts.isObjectLiteralExpression(object)) return undefined;
  const found = object.properties.find(
    (p) => ts.isPropertyAssignment(p) && p.name.getText() === key,
  );
  return found?.initializer;
}

const stringList = (expression) =>
  expression && ts.isArrayLiteralExpression(expression)
    ? expression.elements.map(literal).filter((text) => text !== undefined)
    : [];

const KEYWORD_TYPES = new Set([
  ts.SyntaxKind.StringKeyword,
  ts.SyntaxKind.NumberKeyword,
  ts.SyntaxKind.BooleanKeyword,
  ts.SyntaxKind.UndefinedKeyword,
  ts.SyntaxKind.UnknownKeyword,
  ts.SyntaxKind.AnyKeyword,
]);

/**
 * A union of literals and keywords, written in the kit's quotes; null for anything else. Used for
 * a third-party alias, whose definition as written keeps its author's order, where the checker
 * orders a union by when it first met each member and so by unrelated code.
 */
function plainTypeText(node) {
  if (ts.isUnionTypeNode(node)) {
    const members = node.types.map(plainTypeText);
    return members.includes(null) ? null : members.join(' | ');
  }
  if (ts.isLiteralTypeNode(node)) {
    return ts.isStringLiteral(node.literal)
      ? `'${node.literal.text.replace(/'/g, "\\'")}'`
      : node.getText();
  }
  return KEYWORD_TYPES.has(node.kind) ? node.getText() : null;
}

// --- the extractor -------------------------------------------------------------------------------

/** Reads one kit: the public API of each entry point, and the problems with its docs. */
class KitReader {
  constructor(root) {
    this.root = root;
    this.library = join(root, LIBRARY);
    this.entries = entryNames(root);
    this.program = createProgram(root);
    this.checker = this.program.getTypeChecker();
    this.problems = [];
    /** Kit identifiers the docs name, judged once every public member's name is known. */
    this.mentions = [];
  }

  read() {
    const exports = this.entries.map((entry) => {
      const packages = this.packageReexports(entry);
      const wholesale = new Set(packages.flatMap(({ symbols }) => symbols));
      const symbols = this.exportsOf(entry).filter((symbol) => !wholesale.has(symbol));
      return { entry, symbols, packages };
    });
    this.publicNames = new Set(exports.flatMap(({ symbols }) => symbols.map((s) => s.name)));
    this.kitNames = this.declaredNames();

    const entries = [];
    const reexports = [];
    for (const { entry, symbols, packages } of exports) {
      // The statement's doc is read now, once every public name is known to refer to.
      const parts = packages.map(({ name, statement }) => {
        const doc = this.doc(statement, name);
        if (!doc.blocks.length)
          this.problem(statement, `export * from '${name}' has no doc comment`);
        return {
          name,
          kind: 'reexport',
          package: true,
          import: importPath(entry),
          ...this.docFields(doc),
          source: posix(relative(this.root, this.entryFile(entry))),
        };
      });
      for (const symbol of symbols) {
        const target =
          symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
        const declaration = target.declarations?.[0];
        const owner = declaration && this.owningEntry(declaration.getSourceFile().fileName);
        const specifier = symbol.declarations?.find(ts.isExportSpecifier);
        if (!owner) {
          this.problem(
            specifier ?? this.program.getSourceFile(this.entryFile(entry)),
            `${symbol.name} is declared outside the kit; export only the kit's own parts`,
          );
        } else if (owner !== entry) {
          const comment = specifier ? lineCommentAbove(specifier.parent.parent) : [];
          const note = blocksOf(comment, this.publicNames);
          parts.push({ name: symbol.name, kind: 'reexport', from: importPath(owner), note });
          reexports.push({ owner, name: symbol.name, import: importPath(entry), note });
        } else {
          parts.push(this.part(target, symbol.name));
        }
      }
      entries.push({ entry, import: importPath(entry), parts });
    }

    for (const { owner, name, import: from, note } of reexports) {
      const part = entries.find((e) => e.entry === owner).parts.find((p) => p.name === name);
      if (!part) {
        throw new Error(`${name} is re-exported from ${from} but not exported by its owner`);
      }
      (part.alsoExportedFrom ??= []).push({ import: from, note });
    }
    for (const entry of entries) entry.parts.sort(byName);

    // A name that is also a public part's member (a note's `along`) is that member.
    const members = new Set(memberNames(entries.flatMap((entry) => entry.parts)));
    const names = { declared: this.kitNames, public: this.publicNames, members };
    for (const { node, owner, code, name } of this.mentions) {
      if (isHidden(name, names)) this.problem(node, hiddenMention(owner, code));
    }
    return { entries, names, problems: this.problemList() };
  }

  entryFile(entry) {
    return entry === 'primary'
      ? join(this.library, 'src/public-api.ts')
      : join(this.library, entry, 'src/public-api.ts');
  }

  /**
   * The `export * from 'package'` statements of an entry whose package lies outside the kit: each
   * is one part named after the package, with the statement's doc, and its names are no parts of
   * their own (a package such as `lucide` exports thousands, and the docs cannot judge them).
   */
  packageReexports(entry) {
    const file = this.program.getSourceFile(this.entryFile(entry));
    const found = [];
    for (const statement of file.statements) {
      if (!ts.isExportDeclaration(statement) || statement.exportClause) continue;
      if (!statement.moduleSpecifier) continue;
      const module = this.checker.getSymbolAtLocation(statement.moduleSpecifier);
      const owner = module?.declarations?.[0]?.getSourceFile().fileName;
      if (!owner || this.isKitFile(owner)) continue;
      const name = statement.moduleSpecifier.text;
      found.push({ name, statement, symbols: this.checker.getExportsOfModule(module) });
    }
    return found;
  }

  /** The entry's exports, without `ɵ` names: the kit's shared internals, not for apps. */
  exportsOf(entry) {
    const file = this.program.getSourceFile(this.entryFile(entry));
    if (!file) throw new Error(`${this.entryFile(entry)} is not in the library's tsconfig`);
    return this.checker
      .getExportsOfModule(this.checker.getSymbolAtLocation(file))
      .filter((symbol) => !symbol.name.startsWith('ɵ'));
  }

  /** Every top-level name the kit's own source declares, public or not. */
  declaredNames() {
    const names = new Set();
    for (const file of this.program.getSourceFiles()) {
      if (file.isDeclarationFile || !this.isKitFile(file.fileName)) continue;
      for (const statement of file.statements) {
        if (ts.isVariableStatement(statement)) {
          for (const d of statement.declarationList.declarations) names.add(d.name.getText());
        } else if (statement.name && ts.isIdentifier(statement.name)) {
          names.add(statement.name.text);
        }
      }
    }
    return names;
  }

  isKitFile(fileName) {
    return !relative(this.library, fileName).startsWith('..');
  }

  /** The entry whose folder holds a file: `src/` is the primary, `<name>/src/` a secondary. */
  owningEntry(fileName) {
    const [first, second] = relative(this.library, fileName).split(sep);
    if (first === 'src') return 'primary';
    if (second === 'src' && this.entries.includes(first)) return first;
    return null;
  }

  problem(node, message) {
    this.problems.push(problemAt(this.root, node, message));
  }

  problemList() {
    return formatProblems(this.problems);
  }

  typeText(type) {
    return this.checker.typeToString(type, undefined, TYPE_TEXT);
  }

  /** A signal's type arguments (`InputSignalWithTransform<T, W>` gives T and W). */
  typeArguments(type) {
    if (type.flags & ts.TypeFlags.Object && type.objectFlags & ts.ObjectFlags.Reference) {
      // An interface's reference may carry its `this` type last; only the declared ones count.
      const declared = type.target.typeParameters?.length ?? 0;
      return this.checker.getTypeArguments(type).slice(0, declared);
    }
    return type.aliasTypeArguments ?? [];
  }

  /** Whether an identifier names Angular's own export, not a local helper of the same name. */
  isAngular(identifier) {
    let symbol = this.checker.getSymbolAtLocation(identifier);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) {
      symbol = this.checker.getAliasedSymbol(symbol);
    }
    const file = symbol?.declarations?.[0]?.getSourceFile().fileName ?? '';
    return /[/\\]@angular[/\\]core[/\\]/.test(file);
  }

  /** A doc as blocks, with its tags; problems in its text are reported against `owner`. */
  doc(node, owner) {
    const { body, tags } = rawDoc(node);
    const result = { blocks: this.blocks(body, node, owner), tags };
    const deprecated = tags.find((tag) => tag.name === 'deprecated');
    if (deprecated) result.deprecated = this.blocks(deprecated.lines, node, owner);
    for (const tag of tags.filter((t) => !TAGS.has(t.name))) {
      this.problem(node, `${owner} has the unknown tag @${tag.name}; its text would be lost`);
    }
    return result;
  }

  /** Doc text as blocks; what it names of the kit's own identifiers is kept to be judged. */
  blocks(lines, node, owner) {
    const blocks = blocksOf(lines, this.publicNames);
    for (const { code, name } of kitMentions(blocks, this.kitNames)) {
      this.mentions.push({ node, owner, code, name });
    }
    return blocks;
  }

  /** The doc fields of a part or member: `doc`, and `deprecated` when it is. */
  docFields(doc) {
    return { doc: doc.blocks, ...(doc.deprecated && { deprecated: doc.deprecated }) };
  }

  /** A part's doc, which every public part must have. */
  partDoc(node, name) {
    const doc = this.doc(node, name);
    if (!doc.blocks.length) this.problem(node, `${name} has no doc comment`);
    return doc;
  }

  part(symbol, name) {
    const declarations = symbol.declarations ?? [];
    const declaration = declarations[0];
    const source = posix(relative(this.root, declaration.getSourceFile().fileName));
    if (ts.isClassDeclaration(declaration)) return { ...this.classPart(declaration, name), source };

    if (ts.isFunctionDeclaration(declaration)) {
      const overloads = declarations.filter(ts.isFunctionDeclaration);
      const doc = this.partDoc(this.documented(overloads), name);
      const signature = this.signature(overloads, name);
      return { name, kind: 'function', signature, ...this.docFields(doc), source };
    }
    if (ts.isVariableDeclaration(declaration)) {
      const doc = this.partDoc(declaration, name);
      const init = declaration.initializer;
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        const signature = this.signature([init], name);
        return { name, kind: 'function', signature, ...this.docFields(doc), source };
      }
      const type = declaration.type
        ? oneLine(declaration.type.getText())
        : this.typeText(this.checker.getTypeAtLocation(declaration.name));
      return { name, kind: 'const', type, ...this.docFields(doc), source };
    }
    if (ts.isTypeAliasDeclaration(declaration)) {
      const doc = this.partDoc(declaration, name);
      return {
        name,
        kind: 'type',
        ...this.typeParameters(declaration),
        definition: declaration.type.getText(),
        ...this.docFields(doc),
        source,
      };
    }
    if (ts.isInterfaceDeclaration(declaration)) {
      const doc = this.partDoc(declaration, name);
      const members = declaration.members.filter(ts.isPropertySignature).map((m) => ({
        name: m.name.getText(),
        type: m.type ? oneLine(m.type.getText()) : this.typeText(this.checker.getTypeAtLocation(m)),
        ...(m.questionToken && { optional: true }),
        ...this.docFields(this.doc(m, `${name}.${m.name.getText()}`)),
      }));
      const methods = this.methods(declaration.members.filter(ts.isMethodSignature), name);
      return {
        name,
        kind: 'interface',
        ...this.typeParameters(declaration),
        ...this.heritage(declaration),
        members,
        ...(methods.length && { methods }),
        ...this.docFields(doc),
        source,
      };
    }
    throw new Error(`${source}: ${name} is a ${ts.SyntaxKind[declaration.kind]}, not documented`);
  }

  typeParameters(node) {
    return node.typeParameters
      ? { typeParameters: node.typeParameters.map((t) => oneLine(t.getText())) }
      : {};
  }

  /** What a class or interface extends, as written: its members are documented there. */
  heritage(node) {
    const clause = node.heritageClauses?.find((h) => h.token === ts.SyntaxKind.ExtendsKeyword);
    return clause ? { extends: clause.types.map((t) => oneLine(t.getText())) } : {};
  }

  /** The first of several declarations (overloads) that has a doc comment, else the first. */
  documented(declarations) {
    return declarations.find((d) => rawDoc(d).body.some((l) => l.trim())) ?? declarations[0];
  }

  /** As written, one line per overload; an overloaded implementation's own is not public. */
  signature(declarations, name) {
    const shown = declarations.length > 1 ? declarations.filter((d) => !d.body) : declarations;
    return shown
      .map((d) => {
        const generics = d.typeParameters
          ? `<${d.typeParameters.map((t) => t.getText()).join(', ')}>`
          : '';
        const parameters = d.parameters.map((p) => p.getText()).join(', ');
        const returns = d.type
          ? d.type.getText()
          : this.typeText(this.checker.getSignatureFromDeclaration(d).getReturnType());
        return oneLine(`${name}${generics}(${parameters}): ${returns}`);
      })
      .join('\n');
  }

  /** Methods grouped by name (overloads together), in source order. */
  methods(declarations, owner) {
    const names = [...new Set(declarations.map((d) => d.name.getText()))];
    return names.map((name) => {
      const overloads = declarations.filter((d) => d.name.getText() === name);
      const doc = this.doc(this.documented(overloads), `${owner}.${name}`);
      return { name, signature: this.signature(overloads, name), ...this.docFields(doc) };
    });
  }

  angularDecorator(cls) {
    for (const decorator of ts.getDecorators(cls) ?? []) {
      const call = decorator.expression;
      if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression)) continue;
      if (!this.isAngular(call.expression)) continue;
      return { name: call.expression.text, meta: call.arguments[0] };
    }
    return null;
  }

  /** Whether a directive injects its own `TemplateRef`, which makes it a `*` directive. */
  injectsTemplateRef(cls) {
    const visit = (node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'inject' &&
        this.isAngular(node.expression)
      ) {
        const [token] = node.arguments;
        if (token && ts.isIdentifier(token) && token.text === 'TemplateRef') return true;
      }
      return ts.forEachChild(node, visit) ?? false;
    };
    return visit(cls);
  }

  classKind(cls, decorator, selector) {
    if (decorator?.name === 'Component') return 'component';
    if (decorator?.name === 'Injectable') return 'service';
    if (decorator?.name !== 'Directive') return 'class';
    if (selector?.startsWith('ng-template[')) return 'template';
    return this.injectsTemplateRef(cls) ? 'structural' : 'directive';
  }

  classPart(cls, name) {
    const doc = this.partDoc(cls, name);
    const decorator = this.angularDecorator(cls);
    const selector = literal(property(decorator?.meta, 'selector'));
    const exportAs = literal(property(decorator?.meta, 'exportAs'));
    const kind = this.classKind(cls, decorator, selector);
    const hidden = ts.ModifierFlags.Private | ts.ModifierFlags.Protected | ts.ModifierFlags.Static;
    const isInternal = (member) => rawDoc(member).tags.some((tag) => tag.name === 'internal');

    const own = { input: [], model: [], output: [] };
    const properties = [];
    const methods = [];
    for (const member of cls.members) {
      if (ts.getCombinedModifierFlags(member) & hidden || isInternal(member)) continue;
      if (!member.name || ts.isPrivateIdentifier(member.name)) continue;
      const memberName = member.name.getText();
      if (ts.isMethodDeclaration(member)) {
        if (!HOOKS.has(memberName)) methods.push(member);
        continue;
      }
      if (!ts.isPropertyDeclaration(member) && !ts.isGetAccessorDeclaration(member)) continue;
      const signal = ts.isPropertyDeclaration(member) && this.signalCall(member.initializer);
      if (signal) {
        own[signal.fn].push(this.signalMember(member, signal, name));
      } else {
        const type = member.type
          ? oneLine(member.type.getText())
          : this.typeText(this.checker.getTypeAtLocation(member));
        const memberDoc = this.doc(member, `${name}.${memberName}`);
        properties.push({ name: memberName, type, ...this.docFields(memberDoc) });
      }
    }
    const forwarded = this.forwarded(cls, decorator?.meta, own, doc, name);
    const groups = {
      inputs: [...own.input, ...forwarded.input],
      models: [...own.model, ...forwarded.model],
      outputs: [...own.output, ...forwarded.output],
      context: kind === 'template' ? this.context(cls, name) : [],
      properties,
      methods: this.methods(methods, name),
    };
    return {
      name,
      kind,
      ...this.typeParameters(cls),
      ...this.heritage(cls),
      ...(selector && { selector }),
      ...(exportAs && { exportAs }),
      ...this.docFields(doc),
      ...Object.fromEntries(Object.entries(groups).filter(([, list]) => list.length)),
    };
  }

  /** `input(…)`, `input.required(…)`, `model(…)`, `model.required(…)`, `output(…)`, Angular's. */
  signalCall(init) {
    if (!init || !ts.isCallExpression(init)) return null;
    const callee = init.expression;
    let identifier = callee;
    let required = false;
    if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'required') {
      identifier = callee.expression;
      required = true;
    }
    if (!ts.isIdentifier(identifier)) return null;
    const fn = identifier.text;
    if (!['input', 'model', 'output'].includes(fn) || !this.isAngular(identifier)) return null;
    return { fn, required, call: init };
  }

  signalMember(member, { fn, required, call }, owner) {
    // The options are the only argument of `output()` and of the required forms, else the second.
    const options = call.arguments[fn === 'output' || required ? 0 : 1];
    const alias = literal(property(options, 'alias'));
    const transform = property(options, 'transform')?.getText();
    const propertyName = member.name.getText();
    const [read, write] = this.typeArguments(this.checker.getTypeAtLocation(member));
    const [explicit, explicitWrite] = call.typeArguments ?? [];
    const name = alias ?? propertyName;
    const initial = fn !== 'output' && !required ? call.arguments[0] : undefined;
    const doc = this.doc(member, `${owner}.${name}`);
    if (!doc.blocks.length) this.problem(member, `${owner}.${name} has no doc comment`);
    return {
      name,
      ...(alias && { property: propertyName }),
      type: explicit ? oneLine(explicit.getText()) : this.typeText(read),
      ...(required && { required: true }),
      ...(initial && { default: oneLine(initial.getText()) }),
      ...(transform && { transform: oneLine(transform) }),
      ...(transform &&
        !ATTRIBUTE_TRANSFORMS.has(transform) && {
          accepts: explicitWrite ? oneLine(explicitWrite.getText()) : this.typeText(write),
        }),
      ...this.docFields(doc),
    };
  }

  /**
   * The bindings a part forwards from the primitives it hosts (`hostDirectives` inputs and
   * outputs), each under its public name and in the kit's words: the primitive is never named,
   * and its documentation is not the kit's, so each takes its doc from the part's `@input` or
   * `@output` tag. An own input or model of the same public name is that binding, and wins. A
   * forwarded model whose change output is forwarded beside it is a two-way binding.
   */
  forwarded(cls, meta, own, classDoc, owner) {
    const found = { input: [], model: [], output: [] };
    const taken = new Set([...own.input, ...own.model].map((m) => m.name));
    const parse = (spec) => {
      const [inner, alias] = spec.split(':').map((s) => s.trim());
      return { inner, name: alias ?? inner };
    };
    const hosts = property(meta, 'hostDirectives');
    for (const host of hosts && ts.isArrayLiteralExpression(hosts) ? hosts.elements : []) {
      const directive = property(host, 'directive');
      if (!directive) continue;
      const constructors = this.checker.getTypeAtLocation(directive).getConstructSignatures();
      const instance = constructors[0]?.getReturnType();
      const outputs = stringList(property(host, 'outputs')).map(parse);
      for (const { inner, name } of stringList(property(host, 'inputs')).map(parse)) {
        if (taken.has(name)) continue;
        const type = this.memberType(instance, inner);
        const change = outputs.findIndex(
          (o) => o.inner === `${inner}Change` && o.name === `${name}Change`,
        );
        if (this.isModelSignal(type) && change >= 0) {
          outputs.splice(change, 1);
          found.model.push({ name, type: this.vocabulary(this.typeArguments(type)[0]) });
        } else {
          // What a template may bind: the transform's input type where there is one.
          const [read, write] = type ? this.typeArguments(type) : [];
          const bound = write ?? read ?? type;
          found.input.push({ name, type: bound ? this.vocabulary(bound) : 'unknown' });
        }
      }
      for (const { inner, name } of outputs) {
        const type = this.memberType(instance, inner);
        const model = inner.endsWith('Change') && this.memberType(instance, inner.slice(0, -6));
        const emitted = type
          ? this.typeArguments(type)[0]
          : this.isModelSignal(model) && this.typeArguments(model)[0];
        found.output.push({ name, type: emitted ? this.vocabulary(emitted) : 'unknown' });
      }
    }

    const tagged = { input: new Map(), output: new Map() };
    for (const tag of classDoc.tags.filter((t) => t.name in tagged)) {
      const [first, ...rest] = tag.lines;
      const [, binding, text] = first.match(/^(\S*)\s*(.*)$/);
      tagged[tag.name].set(binding, [text, ...rest]);
    }
    const result = {};
    for (const [group, tag] of [
      ['input', 'input'],
      ['model', 'input'],
      ['output', 'output'],
    ]) {
      result[group] = found[group].map((binding) => {
        const lines = tagged[tag].get(binding.name);
        tagged[tag].delete(binding.name);
        if (!lines) {
          this.problem(
            cls,
            `${owner}.${binding.name} is forwarded and has no \`@${tag} ${binding.name}\` tag`,
          );
        }
        const doc = lines ? this.blocks(lines, cls, `${owner}.${binding.name}`) : [];
        return { ...binding, forwarded: true, doc };
      });
    }
    for (const [tag, rest] of Object.entries(tagged)) {
      for (const binding of rest.keys()) {
        this.problem(cls, `${owner} has an \`@${tag} ${binding}\` tag but forwards no ${binding}`);
      }
    }
    return result;
  }

  memberType(instance, name) {
    const symbol = instance?.getProperty(name);
    return symbol && this.checker.getTypeOfSymbol(symbol);
  }

  isModelSignal(type) {
    return !!type && type.getSymbol()?.getName() === 'ModelSignal';
  }

  /**
   * A forwarded binding's type in the kit's words: an alias declared outside the kit (brain's
   * `BrnTooltipPosition`, the CDK's `BooleanInput`) is spelled out, since apps see neither.
   */
  vocabulary(type) {
    const declaration = type.aliasSymbol?.declarations?.[0];
    if (!declaration || this.isKitFile(declaration.getSourceFile().fileName)) {
      return this.typeText(type);
    }
    const plain = ts.isTypeAliasDeclaration(declaration) && plainTypeText(declaration.type);
    return (
      plain ||
      this.checker.typeToString(type, undefined, TYPE_TEXT | ts.TypeFormatFlags.InTypeAlias)
    );
  }

  /**
   * A template directive's `let-` variables, from `ngTemplateContextGuard(…): context is X`. The
   * context type is not exported, so the docs show its members, not its name.
   */
  context(cls, owner) {
    const guard = cls.members.find(
      (m) => ts.isMethodDeclaration(m) && m.name.getText() === 'ngTemplateContextGuard',
    );
    if (!guard?.type || !ts.isTypePredicateNode(guard.type) || !guard.type.type) return [];
    const contextType = this.checker.getTypeFromTypeNode(guard.type.type);
    return contextType.getProperties().map((symbol) => {
      const declaration = symbol.valueDeclaration ?? symbol.declarations[0];
      const type = declaration.type
        ? oneLine(declaration.type.getText())
        : this.typeText(this.checker.getTypeOfSymbol(symbol));
      const doc = this.doc(declaration, `${owner} context ${symbol.name}`);
      return { name: symbol.name, type, ...this.docFields(doc) };
    });
  }
}

// --- examples ------------------------------------------------------------------------------------

/**
 * Example files in the order the page shows them: a numeric prefix (`2-`, `10-`) orders as a
 * number, so `2-` comes before `10-` with no zero padding; a file without one comes after those
 * that have one, in code-point order.
 */
const byExampleName = (a, b) => {
  const prefix = (name) => name.match(/^(\d+)-/)?.[1];
  const [first, second] = [prefix(a), prefix(b)];
  if (first && second) return Number(first) - Number(second) || byCodePoint(a, b);
  if (first || second) return first ? -1 : 1;
  return byCodePoint(a, b);
};
const indent = (text, spaces) => text.replace(/\n/g, `\n${' '.repeat(spaces)}`);

/**
 * `text` as runs of one kind each, `[kind, text]`, which spell the text again: keywords, strings
 * (a template string, `${}` parts included, is one run), comments, and the rest as `text`. The
 * scanner alone, with no parse, so the showcase colors code with the theme's tokens and needs no
 * highlighter.
 */
export function highlight(text) {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    ts.LanguageVariant.Standard,
    text,
  );
  const tokens = [];
  /** Open braces of each `${` being scanned; a `}` at zero closes it and the string goes on. */
  const templates = [];
  for (let at = 0, token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken;) {
    let kind = templates.length ? 'string' : null;
    if (token === ts.SyntaxKind.TemplateHead) {
      templates.push(0);
      kind = 'string';
    } else if (token === ts.SyntaxKind.OpenBraceToken && templates.length) {
      templates[templates.length - 1]++;
    } else if (token === ts.SyntaxKind.CloseBraceToken && templates.length) {
      if (templates.at(-1)) templates[templates.length - 1]--;
      else if (scanner.reScanTemplateToken(false) === ts.SyntaxKind.TemplateTail) templates.pop();
    }
    const end = scanner.getTokenEnd();
    tokens.push({ token, kind, from: at, to: end });
    at = end;
    token = scanner.scan();
  }

  // Each token's significant neighbors (not whitespace or a comment), for `kindOf`.
  const significant = tokens.map((_, i) => i).filter((i) => !ts.isTrivia(tokens[i].token));
  const neighbors = new Map(
    significant.map((i, k) => [
      i,
      [tokens[significant[k - 1]]?.token, tokens[significant[k + 1]]?.token],
    ]),
  );
  const runs = [];
  for (const [i, entry] of tokens.entries()) {
    const kind = entry.kind ?? kindOf(entry.token, neighbors.get(i));
    const piece = text.slice(entry.from, entry.to);
    if (runs.at(-1)?.[0] === kind) runs.at(-1)[1] += piece;
    else runs.push([kind, piece]);
  }
  return runs;
}

/**
 * A stylesheet as runs: its comments, and the rest as `text`. Not the TypeScript scanner's job:
 * a CSS property named like a keyword (`content`, `in`) would be colored as one.
 */
export const highlightCss = (text) => commentsAndText(text, /(\/\*[\s\S]*?\*\/)/);

/**
 * A template as runs: its comments, and the rest as `text`. An Angular template is no TypeScript,
 * so the scanner would color its words (`for`, `let`) as keywords.
 */
export const highlightHtml = (text) => commentsAndText(text, /(<!--[\s\S]*?-->)/);

/** `text` as runs: what `comment` (one capturing group) matches as comments, the rest as `text`. */
function commentsAndText(text, comment) {
  const runs = [];
  text.split(comment).forEach((piece, i) => {
    if (piece) runs.push([i % 2 ? 'comment' : 'text', piece]);
  });
  return runs;
}

/** A file of a snippet as runs, by its kind: a stylesheet, a template or TypeScript. */
function highlightFile(name, text) {
  if (name.endsWith('.css')) return highlightCss(text);
  if (name.endsWith('.html')) return highlightHtml(text);
  return highlight(text);
}

/** What color a token that is not inside a template string gets. */
function kindOf(token, [before, after] = []) {
  if (
    token === ts.SyntaxKind.SingleLineCommentTrivia ||
    token === ts.SyntaxKind.MultiLineCommentTrivia
  ) {
    return 'comment';
  }
  if (
    token === ts.SyntaxKind.StringLiteral ||
    token === ts.SyntaxKind.NoSubstitutionTemplateLiteral
  ) {
    return 'string';
  }
  if (token < ts.SyntaxKind.FirstKeyword || token > ts.SyntaxKind.LastKeyword) return 'text';
  // A word that is a keyword only in some places (`type`, `from`) is a name after a dot or before
  // a colon: `obj.type`, `{ type: 1 }`.
  if (token > ts.SyntaxKind.LastReservedWord) {
    if (
      before === ts.SyntaxKind.DotToken ||
      before === ts.SyntaxKind.QuestionDotToken ||
      after === ts.SyntaxKind.ColonToken
    ) {
      return 'text';
    }
  }
  return 'keyword';
}

/**
 * A class name in words: `MessagingPipeline` is "Messaging pipeline", `ROIEditor` "ROI editor",
 * `DrivingIn3D` "Driving in 3D": capitals after digits are one word with them, kept as written.
 */
function titleOf(className) {
  const words = className
    .replace(/([a-z])(\d+[A-Z]+(?![a-z]))/g, '$1 $2')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/(\d)([A-Z][a-z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(' ');
  return words
    .map((word, i) => {
      if (/^(?=.*[A-Z])[A-Z\d]{2,}$/.test(word)) return word;
      return i ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

const isExported = (statement) =>
  ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false;

const isComponentDecorator = (decorator) =>
  ts.isCallExpression(decorator.expression) &&
  decorator.expression.expression.getText() === 'Component';

/** The kit parts a file imports, as `<import path>#<name>`, in the order written. */
function showsOf(sourceFile) {
  const shown = new Set();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const from = statement.moduleSpecifier.text;
    if (from !== '@sima-palette/ui' && !from.startsWith('@sima-palette/ui/')) continue;
    for (const element of statement.importClause?.namedBindings?.elements ?? []) {
      if (ts.isImportSpecifier(element))
        shown.add(`${from}#${(element.propertyName ?? element.name).text}`);
    }
  }
  return [...shown];
}

/**
 * Reads the showcase's examples: every `*.example.ts` directly in a folder of `EXAMPLES_DIR`, the
 * folder being the topic. Each is one standalone component. Its class doc is its caption, which the
 * page shows as prose and the snippet leaves out, and may end in the bare tags that say how the
 * page shows it (`EXAMPLE_OPTIONS`); its other source is the snippet, as the file has it, plus as
 * extras, in this order, the template it names (`templateUrl`), the files of its topic folder that
 * it imports (a data file, say) and the stylesheets it names (`styleUrl`). So what the page renders
 * and what it shows are the same files. Returns the topics, each with its examples in file-name
 * order, and the problems (a caption missing, a bad class, an import, template or stylesheet that
 * is no file of the topic folder); an example that cannot be read is left out. The showcase's
 * `app.ts` is appended to the examples of its topic (`SHELL_EXTRA`), with its template.
 */
export function extractExamples(root, kit = extractKit(root)) {
  const base = join(root, EXAMPLES_DIR);
  const found = [];
  const topics = [];
  if (existsSync(base)) {
    const folders = readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort(byCodePoint);
    for (const topic of folders) {
      const examples = readTopic({ root, topic, kit, found });
      if (examples.length) topics.push({ topic, examples });
    }
  }
  // The shell's source joins its topic's examples when the topic has some, and is nothing else.
  const shell = topics.find((entry) => entry.topic === SHELL_EXTRA.topic);
  if (shell) {
    const example = readShellExtra({ root, kit, found, taken: shell.examples });
    if (example) shell.examples.push(example);
  }
  // Two examples that both import a data file report its problems twice.
  const problems = formatProblems([...new Map(found.map((p) => [JSON.stringify(p), p])).values()]);
  return { topics, problems };
}

/**
 * The one exported component of an example file, or undefined with the problem reported: an
 * example is one component.
 */
function exportedComponent(sourceFile, report) {
  const exported = sourceFile.statements.filter((s) => ts.isClassDeclaration(s) && isExported(s));
  if (exported.length !== 1) {
    const message = `has ${exported.length ? 'more than one' : 'no'} exported class; an example is one component`;
    report(exported[1] ?? sourceFile.statements[0] ?? sourceFile, message);
    return undefined;
  }
  const [cls] = exported;
  if (!ts.getDecorators(cls)?.some(isComponentDecorator)) {
    report(cls, `${cls.name.text} is not a component`);
    return undefined;
  }
  return cls;
}

/**
 * How the docs show an example, each a bare tag in its class doc: `@unpadded`, its live area
 * without the inset (a drawing that fills its card), `@page`, a route of its own that the card
 * links to (an example that needs the whole page: its own toolbar, tabs, panel or shell), and
 * `@gallery`, the one example whose picture stands for its topic in the README's gallery
 * (`tools/readme-gallery.mjs`), and `@animated`, an example whose point is motion, which the
 * Markdown docs show as an animation beside its still picture (`tools/docs-capture.mjs`), and
 * `@unpictured`, an example the Markdown docs show without a picture (one whose point is what a
 * widget reports to the app, which a picture cannot show). Tags that take words: `@capture`
 * (`parseCapture`), `@animated`'s optional length and rate (`parseAnimated`), `@play`, a step of
 * the script the docs' pictures run (`parsePlay`), `@hide`, the controls they hide, and `@still`,
 * the moment the still is taken (`parseStill`).
 */
const EXAMPLE_OPTIONS = ['unpadded', 'page', 'gallery', 'animated', 'unpictured'];

/** What `@capture` may do before the example's picture is taken (`tools/docs-capture.mjs`). */
export const CAPTURE_ACTIONS = ['click', 'hover'];

/**
 * An example's `@capture` tag, `@capture click <selector>` or `@capture hover <selector>`, read
 * from its lines (the first is the tag's own, the rest run on to the next tag or the comment's
 * end): the action and its CSS selector, or the reason it cannot be read. The picture of an
 * example whose content opens in an overlay (a popover, a dialog, a toast) shows that content.
 */
export function parseCapture(lines) {
  const [first = '', ...rest] = lines;
  if (rest.some((line) => line.trim())) return 'has text after it; the tag is one line';
  const match = first.trim().match(/^(\S+)\s+(.+)$/);
  if (!match)
    return `needs an action and a selector: @capture ${CAPTURE_ACTIONS.join('|')} <selector>`;
  const [, action, target] = match;
  if (!CAPTURE_ACTIONS.includes(action)) {
    return `has the action ${action}; it is ${CAPTURE_ACTIONS.join(' or ')}`;
  }
  return { action, target: target.trim() };
}

/** What a step of `@play` does (`tools/docs-capture.mjs`): hover or click a target, or wait. */
export const PLAY_ACTIONS = ['hover', 'click', 'wait'];

/** The longest a step of `@play` may wait, and an animation's bounds, so a typo cannot stall. */
const PLAY_WAIT_MAX_MS = 10_000;
const ANIMATION_SECONDS = [1, 20];
const STILL_SECONDS_MAX = 20;
const ANIMATION_FPS = [5, 30];

/**
 * A line of tag text, or the reason it is not one: a tag runs on to the next one, so text on a
 * second line would be read as part of the tag, not of the caption.
 */
function tagLine(lines) {
  const [first = '', ...rest] = lines;
  return rest.some((line) => line.trim()) ? null : first.trim();
}

/**
 * An example's `@play` tag, one step of the script the docs' pictures run before a still and
 * during an animation (`tools/docs-capture.mjs`): `@play hover <selector>` or `@play click
 * <selector>`, a target in the example, optionally `at <x>%,<y>%` of its box before the selector
 * (its middle by default), or `@play wait <ms>`. The step, or the reason it cannot be read.
 */
export function parsePlay(lines) {
  const line = tagLine(lines);
  if (line === null) return 'has text after it; a step is one line';
  const [action = '', ...words] = line.split(/\s+/);
  if (!PLAY_ACTIONS.includes(action)) {
    return `has the action ${action || 'nothing'}; it is ${PLAY_ACTIONS.join(', ')}`;
  }
  if (action === 'wait') {
    const ms = Number(words.join(' ').replace(/ms$/, ''));
    if (!Number.isInteger(ms) || ms <= 0 || ms > PLAY_WAIT_MAX_MS) {
      return `wait takes a number of ms up to ${PLAY_WAIT_MAX_MS}`;
    }
    return { action, ms };
  }
  const rest = words.join(' ');
  const at = rest.match(/^at\s+(\d+(?:\.\d+)?)%,(\d+(?:\.\d+)?)%\s+(.+)$/);
  if (at) {
    const [x, y] = [Number(at[1]), Number(at[2])];
    if (x > 100 || y > 100) return 'has a point outside its target; at takes 0% to 100%';
    return { action, at: { x, y }, target: at[3].trim() };
  }
  if (rest.startsWith('at ')) return 'has an at that is not <x>%,<y>%';
  if (!rest) return `needs a selector: @play ${action} [at <x>%,<y>%] <selector>`;
  return { action, target: rest };
}

/**
 * An example's `@animated` tag: bare for the capture's default length and rate, or with either or
 * both, `@animated 6s 20fps`, and `lossy` for an animation that lossless encoding makes too large
 * (blurred gradients that move). Its options (`seconds`, `fps`, `lossy`, each only when given), or
 * the reason it cannot be read.
 */
export function parseAnimated(lines) {
  const line = tagLine(lines);
  if (line === null) return 'has text after it; the tag is one line';
  const timing = {};
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const seconds = word.match(/^(\d+(?:\.\d+)?)s$/);
    const fps = word.match(/^(\d+)fps$/);
    if (seconds && timing.seconds === undefined) timing.seconds = Number(seconds[1]);
    else if (fps && timing.fps === undefined) timing.fps = Number(fps[1]);
    else if (word === 'lossy' && timing.lossy === undefined) timing.lossy = true;
    else return `has ${word}; it takes a length (6s), a rate (20fps) and lossy, each once`;
  }
  const outside = (value, [min, max]) => value !== undefined && (value < min || value > max);
  if (outside(timing.seconds, ANIMATION_SECONDS)) {
    return `runs ${timing.seconds}s; an animation runs ${ANIMATION_SECONDS.join(' to ')}s`;
  }
  if (outside(timing.fps, ANIMATION_FPS)) {
    return `has ${timing.fps}fps; the rate is ${ANIMATION_FPS.join(' to ')}fps`;
  }
  return timing;
}

/**
 * An example's `@still` tag, `@still <seconds>s`: how long the example runs, from its
 * construction, before its still is taken (`tools/docs-capture.mjs`), for an example that changes
 * on a timer (a reply that streams in and pauses), so its still shows the moment meant, the same in
 * every run; timers that start only after a load (a chunk, a grammar) are not pinned to it. With `@capture` or `@play` it is how long the example runs before it is acted on; the still
 * is then taken once the action has settled, as without it. The seconds, or the reason the tag
 * cannot be read.
 */
export function parseStill(lines) {
  const line = tagLine(lines);
  if (line === null) return 'has text after it; the tag is one line';
  const seconds = line.match(/^(\d+(?:\.\d+)?)s$/);
  if (!seconds) return `has ${line || 'nothing'}; it takes a time in seconds (4.3s)`;
  const value = Number(seconds[1]);
  if (value <= 0 || value > STILL_SECONDS_MAX) {
    return `is ${value}s; a still is taken after more than 0 and up to ${STILL_SECONDS_MAX}s`;
  }
  return value;
}

/**
 * An example's caption (its class doc, which is prose and nothing else but the tags of
 * `EXAMPLE_OPTIONS`, `@capture`, `@play`, `@hide` and `@still`), those options, and the file's text
 * less that doc, since the page shows the caption above the example and the snippet is what is
 * left. A caption names only what an app can import: the kit's hidden names are a problem here as
 * in the doc comments of parts (`isHidden`), so prose moved onto a page cannot leak internals.
 */
function readCaption({ cls, sourceFile, kit, report }) {
  const className = cls.name.text;
  const { body, tags } = rawDoc(cls);
  const options = {};
  for (const tag of tags) {
    if (tag.name === 'capture') {
      const capture = parseCapture(tag.lines);
      if (typeof capture === 'string') report(cls, `${className}'s @capture ${capture}`);
      else options.capture = capture;
    } else if (tag.name === 'play') {
      const step = parsePlay(tag.lines);
      if (typeof step === 'string') report(cls, `${className}'s @play ${step}`);
      else (options.play ??= []).push(step);
    } else if (tag.name === 'hide') {
      const target = tagLine(tag.lines);
      if (!target) report(cls, `${className}'s @hide needs a selector, on one line`);
      else if (options.hide) report(cls, `${className} has a second @hide; join the selectors`);
      else options.hide = target;
    } else if (tag.name === 'still') {
      const still = parseStill(tag.lines);
      if (typeof still === 'string') report(cls, `${className}'s @still ${still}`);
      else if (options.still !== undefined) report(cls, `${className} has a second @still`);
      else options.still = still;
    } else if (tag.name === 'animated') {
      const timing = parseAnimated(tag.lines);
      if (typeof timing === 'string') report(cls, `${className}'s @animated ${timing}`);
      else {
        options.animated = true;
        if (Object.keys(timing).length) options.animation = timing;
      }
    } else if (!EXAMPLE_OPTIONS.includes(tag.name)) {
      report(cls, `${className}'s doc has the tag @${tag.name}; an example's doc is its caption`);
    } else if (tag.lines.some((line) => line.trim())) {
      // A tag runs on to the next one, so prose after it would be lost from the caption.
      report(cls, `${className}'s @${tag.name} has text after it; the tag stands alone`);
    } else options[tag.name] = true;
  }
  const caption = blocksOf(body, kit.names.public);
  if (!caption.length) report(cls, `${className} has no caption: write its doc comment`);
  for (const { code, name } of kitMentions(caption, kit.names.declared)) {
    if (isHidden(name, kit.names)) report(cls, hiddenMention(`${className}'s caption`, code));
  }
  const comment = ts.getJSDocCommentsAndTags(cls).filter(ts.isJSDoc).at(-1);
  let text = sourceFile.text;
  if (comment) {
    const end = comment.end + (text[comment.end] === '\n' ? 1 : 0);
    text = text.slice(0, comment.getStart()) + text.slice(end);
  }
  return { caption, options, text };
}

/**
 * The shell's source as an example (`SHELL_EXTRA`): code only, with no component to render.
 * `taken` are the topic's own examples, whose ids it must not repeat.
 */
function readShellExtra({ root, kit, found, taken }) {
  const path = join(root, SHOWCASE_APP, SHELL_EXTRA.file);
  if (!existsSync(path)) {
    const file = posix(relative(root, path));
    const message = `is the ${SHELL_EXTRA.topic} topic's extra example and does not exist`;
    found.push({ file, line: 1, message });
    return undefined;
  }
  const sourceFile = ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const report = (node, message) => found.push(problemAt(root, node, message));
  const cls = exportedComponent(sourceFile, report);
  if (!cls) return undefined;
  // The id is the example's anchor and key, so the topic's own examples may not use it.
  const same = taken.find((example) => example.id === SHELL_EXTRA.id);
  if (same) {
    report(
      cls,
      `the id ${SHELL_EXTRA.id} is already an example of this topic (${same.files[0].name})`,
    );
    return undefined;
  }
  const { caption, text } = readCaption({ cls, sourceFile, kit, report });
  // Its relative imports are the showcase's own, not files to copy: only its template joins it.
  const files = [{ path, name: SHELL_EXTRA.file, text }];
  addNamedFiles({
    cls,
    keys: ['templateUrl'],
    what: 'template',
    dir: dirname(path),
    where: "the showcase's app folder",
    files,
    report,
  });
  return {
    id: SHELL_EXTRA.id,
    title: SHELL_EXTRA.title,
    caption,
    shows: showsOf(sourceFile),
    files: files.map(snippetFile),
  };
}

/** A file of an example as the snippet shows it: its name and its runs. */
const snippetFile = (file) => ({ name: file.name, code: highlightFile(file.name, file.text) });

/**
 * The files the component names in its decorator under `keys` (`templateUrl`, or `styleUrl` and
 * `styleUrls`), appended to `files` once each: the template and the layout are part of what
 * renders, so a copy without them would not look as shown. Each must be a file of `dir`, which
 * the problem calls `where`; `what` names the kind of file in it.
 */
function addNamedFiles({ cls, keys, what, dir, where, files, report }) {
  const options = ts.getDecorators(cls).find(isComponentDecorator).expression.arguments[0];
  const urls = keys.flatMap((key) => {
    const value = property(options, key);
    if (!value) return [];
    return ts.isArrayLiteralExpression(value) ? [...value.elements] : [value];
  });
  for (const url of urls) {
    const text = literal(url);
    const file =
      text === undefined ? undefined : resolve(dirname(cls.getSourceFile().fileName), text);
    if (!file || !existsSync(file) || relative(dir, file).startsWith('..')) {
      report(url, `names the ${what} ${url.getText()}, which is no file of ${where}`);
    } else if (!files.some((entry) => entry.path === file)) {
      files.push({
        path: file,
        name: posix(relative(dir, file)),
        text: readFileSync(file, 'utf8'),
      });
    }
  }
}

/** The topic's examples; its problems go into `found`. */
function readTopic({ root, topic, kit, found }) {
  const dir = join(root, EXAMPLES_DIR, topic);
  const parse = (file) =>
    ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const report = (node, message) => found.push(problemAt(root, node, message));

  /** The topic-folder files `sourceFile` imports, transitively, appended to `files` once each. */
  const addImports = (sourceFile, files) => {
    for (const statement of sourceFile.statements) {
      const specifier =
        (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
        statement.moduleSpecifier;
      if (!specifier || !specifier.text.startsWith('.')) continue;
      const wanted = resolve(dirname(sourceFile.fileName), specifier.text);
      const file = [`${wanted}.ts`, join(wanted, 'index.ts')].find((path) => existsSync(path));
      if (!file || relative(dir, file).startsWith('..')) {
        report(statement, `imports '${specifier.text}', which is no file of its topic folder`);
      } else if (file.endsWith('.example.ts')) {
        report(statement, `imports '${specifier.text}', which is another example`);
      } else if (!files.some((entry) => entry.path === file)) {
        const extra = parse(file);
        files.push({ path: file, name: posix(relative(dir, file)), text: extra.text });
        addImports(extra, files);
      }
    }
  };

  /** The files of the topic folder the component names under `keys`, as `what`. */
  const addNamed = (cls, keys, what, files) =>
    addNamedFiles({ cls, keys, what, dir, where: 'its topic folder', files, report });

  const examples = [];
  const ids = new Map();
  const classes = new Map();
  let gallery = null;
  const names = readdirSync(dir)
    .filter((name) => name.endsWith('.example.ts'))
    .sort(byExampleName);
  for (const name of names) {
    const path = join(dir, name);
    const sourceFile = parse(path);
    const cls = exportedComponent(sourceFile, report);
    if (!cls) continue;
    const className = cls.name.text;
    const id = name.replace(/\.example\.ts$/, '').replace(/^\d+-/, '');
    if (ids.has(id) || classes.has(className)) {
      const same = ids.has(id) ? ids.get(id) : classes.get(className);
      report(
        cls,
        ids.has(id)
          ? `the id ${id} is already an example of this topic (${same})`
          : `${className} is already an example of this topic (${same})`,
      );
      continue;
    }
    ids.set(id, name);
    classes.set(className, name);

    const { caption, options, text } = readCaption({ cls, sourceFile, kit, report });
    if (options.animated && options.capture) {
      // An animation shows the example as it runs; one that acts says how with @play.
      report(cls, `${className} is @animated and has @capture; an animation acts by @play`);
      delete options.animated;
      delete options.animation;
    }
    if (options.play && options.capture) {
      report(cls, `${className} has @play and @capture; @play's steps do what @capture does`);
      delete options.capture;
    }
    if (options.unpictured) {
      // An example with no picture has none to stand for its topic, animate, act on or time.
      for (const tag of ['gallery', 'animated', 'capture', 'play', 'hide', 'still']) {
        if (options[tag] === undefined) continue;
        report(cls, `${className} is @unpictured and has @${tag}; it has no picture`);
        delete options[tag];
      }
      delete options.animation;
    }
    if (options.gallery && gallery) {
      report(cls, `${className} is @gallery, and so is ${gallery}; a topic has one`);
      delete options.gallery;
    } else if (options.gallery) gallery = name;
    // The example's file, then its template, then what it imports and its stylesheets.
    const files = [{ path, name, text }];
    addNamed(cls, ['templateUrl'], 'template', files);
    addImports(sourceFile, files);
    addNamed(cls, ['styleUrl', 'styleUrls'], 'stylesheet', files);

    examples.push({
      id,
      title: titleOf(className),
      component: className,
      ...options,
      caption,
      shows: showsOf(sourceFile),
      files: files.map(snippetFile),
    });
  }
  return examples;
}

/** The examples of one topic as its generated module. */
function renderExamples(topic, examples) {
  // An example with no component (the shell's) is code only: nothing to import.
  const imports = examples
    .filter((example) => example.component)
    .map((example) => {
      const from = pathPosix.relative(
        EXAMPLES_OUTPUT_DIR,
        `${EXAMPLES_DIR}/${topic}/${example.files[0].name.replace(/\.ts$/, '')}`,
      );
      return `import { ${example.component} } from '${from}';`;
    });
  const literal = (example) => {
    const json = (value) => indent(JSON.stringify(value, null, 2), 4);
    const files = example.files.map((file) => {
      // One row per source line (a template string or block comment spans several), so a change
      // to an example reads in the module as the lines it changed.
      const rows = [];
      let row = [];
      for (const token of file.code) {
        row.push(token);
        if (token[1].includes('\n')) rows.push(row.splice(0));
      }
      if (row.length) rows.push(row);
      const code = rows
        .map((r) => `          ${r.map((token) => JSON.stringify(token)).join(',')}`)
        .join(',\n');
      return [
        '      {',
        `        "name": ${JSON.stringify(file.name)},`,
        `        "code": [${code ? `\n${code}\n        ` : ''}]`,
        '      }',
      ].join('\n');
    });
    return [
      '  {',
      `    "id": ${JSON.stringify(example.id)},`,
      `    "title": ${JSON.stringify(example.title)},`,
      ...(example.component ? [`    "component": ${example.component},`] : []),
      ...EXAMPLE_OPTIONS.filter((name) => example[name]).map((name) => `    "${name}": true,`),
      ...(example.capture ? [`    "capture": ${JSON.stringify(example.capture)},`] : []),
      ...(example.animation ? [`    "animation": ${JSON.stringify(example.animation)},`] : []),
      ...(example.play ? [`    "play": ${JSON.stringify(example.play)},`] : []),
      ...(example.hide ? [`    "hide": ${JSON.stringify(example.hide)},`] : []),
      ...(example.still !== undefined ? [`    "still": ${example.still},`] : []),
      `    "caption": ${json(example.caption)},`,
      `    "shows": ${json(example.shows)},`,
      `    "files": [\n${files.join(',\n')}\n    ]`,
      '  }',
    ].join('\n');
  };
  const body = examples.map(literal).join(',\n');
  return (
    `${HEADER}import type { DocsExample } from '../../model';\n${imports.join('\n')}\n\n` +
    `export const EXAMPLES: readonly DocsExample[] = [\n${body},\n];\n`
  );
}

// --- output, check and watch ---------------------------------------------------------------------

/** The public API of every entry point of the kit at `root`, and the problems with its docs. */
export function extractKit(root) {
  return new KitReader(root).read();
}

function render(entry) {
  const data = JSON.stringify(entry, null, 2);
  return `${HEADER}import type { DocsEntry } from '../../model';\n\nexport const API: DocsEntry = ${data};\n`;
}

// --- the kit's icon names and their Lucide glyphs ---------------------------------------------------

export const ICON_REGISTRY = `${LIBRARY}/src/lib/icon/icon-registry.ts`;
export const ICON_GLYPHS_OUTPUT = `${SHOWCASE_APP}/docs/generated/icon-glyphs.ts`;
/** The registry's helpers that turn a Lucide glyph into a kit icon: `drawing(name, Glyph)`. */
const ICON_HELPERS = new Set(['drawing', 'filled']);

/**
 * The Lucide glyph each of the kit's icon names draws, in registry order, read from the source of
 * `NEAT_ICONS` (each entry `drawing('name', Glyph)` or `filled('name', Glyph)`), with a problem for
 * any entry of another shape. The mapping is internal to the kit; the icon finder shows it, so it is
 * read here rather than exported or copied.
 */
export function readIconGlyphs(text, file = ICON_REGISTRY) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const glyphs = [];
  const problems = [];
  let icons;
  source.forEachChild(function find(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'NEAT_ICONS') icons = node;
    else node.forEachChild(find);
  });
  let literal = icons?.initializer;
  while (literal && (ts.isSatisfiesExpression(literal) || ts.isAsExpression(literal))) {
    literal = literal.expression;
  }
  if (!literal || !ts.isObjectLiteralExpression(literal)) {
    return { glyphs, problems: [`${file}: no object literal NEAT_ICONS`] };
  }
  for (const entry of literal.properties) {
    const name = entry.name && ts.isPropertyName(entry.name) ? entry.name.getText() : '?';
    const call = ts.isPropertyAssignment(entry) ? entry.initializer : undefined;
    const glyph = call && ts.isCallExpression(call) ? call.arguments[1] : undefined;
    if (
      !call ||
      !ts.isCallExpression(call) ||
      !ICON_HELPERS.has(call.expression.getText()) ||
      !glyph ||
      !ts.isIdentifier(glyph)
    ) {
      problems.push(`${file}: NEAT_ICONS.${name} is not drawing() or filled() of a Lucide glyph`);
      continue;
    }
    glyphs.push({ name: name.replace(/^['"]|['"]$/g, ''), glyph: glyph.text });
  }
  return { glyphs, problems };
}

/** Lucide's file name of a glyph (`trash-2`) as the name its packages export it by (`Trash2`). */
const pascalName = (file) =>
  file
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

/**
 * Lucide's glyphs by file name (`trash`), as `lucide-static` keys its data, and the other names
 * `lucide` exports each by. An alias is exported as the same drawing as its glyph, so `exports`
 * (name to drawing) is grouped by drawing; the export named after a file is the glyph's own.
 */
export function lucideNames(exports, files) {
  const fileOf = new Map();
  for (const file of files) {
    const drawing = exports[pascalName(file)];
    if (drawing) fileOf.set(drawing, file);
  }
  const fileByExport = new Map();
  const aliases = new Map();
  for (const [name, drawing] of Object.entries(exports)) {
    const file = fileOf.get(drawing);
    if (!file) continue;
    fileByExport.set(name, file);
    if (pascalName(file) !== name) aliases.set(file, [...(aliases.get(file) ?? []), name]);
  }
  return { fileByExport, aliases };
}

/** An object key as Prettier writes it: bare where it is an identifier, single-quoted otherwise. */
const objectKey = (name) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name}'`);

function renderIconGlyphs(glyphs, aliases) {
  const glyphRows = glyphs.map(({ name, file }) => `  ${objectKey(name)}: '${file}',`);
  const aliasRows = [...aliases]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([file, names]) => `  ${objectKey(file)}: [${names.map((n) => `'${n}'`).join(', ')}],`);
  return `${HEADER}import type { NeatIconName } from '@sima-palette/ui';

/**
 * The Lucide glyph each of the kit's icon names draws, in registry order, by the file name
 * \`lucide-static\` keys its drawings and tags by.
 */
export const ICON_GLYPHS: Readonly<Record<NeatIconName, string>> = {
${glyphRows.join('\n')}
};

/** The other names \`@sima-palette/ui/lucide\` exports a glyph by, by its file name. */
export const LUCIDE_ALIASES: Readonly<Record<string, readonly string[]>> = {
${aliasRows.join('\n')}
};
`;
}

/**
 * The icon finder's table: each kit name's glyph by file name, and Lucide's aliases, read from the
 * registry's source and from the `lucide` and `lucide-static` packages the root has installed. The
 * finder reads `lucide-static`'s data only, so it never imports `lucide` whole, which would put
 * every drawing into the showcase's first chunk beside the registry's few.
 */
function iconGlyphsModule(root) {
  const icons = readIconGlyphs(readFileSync(join(root, ICON_REGISTRY), 'utf8'));
  const require = createRequire(join(root, 'package.json'));
  const files = Object.keys(require('lucide-static/icon-nodes.json'));
  const { fileByExport, aliases } = lucideNames(require('lucide'), files);
  const problems = [...icons.problems];
  const glyphs = icons.glyphs.flatMap(({ name, glyph }) => {
    const file = fileByExport.get(glyph);
    if (!file) problems.push(`${ICON_REGISTRY}: NEAT_ICONS.${name} draws ${glyph}, not in lucide`);
    return file ? [{ name, file }] : [];
  });
  return { text: renderIconGlyphs(glyphs, aliases), problems };
}

// --- the docs' search index ---------------------------------------------------------------------

export const SEARCH_INDEX_OUTPUT = `${SHOWCASE_APP}/docs/generated/search-index.ts`;
/** The showcase's topics, which place the index's parts and examples; a fixture has none. */
const TOPICS_FILE = `${SHOWCASE_APP}/docs/topics.ts`;
/** How long a summary may be; the first sentence of a doc is usually shorter. */
const SUMMARY_MAX = 140;

/** A doc's first sentence as plain text, cut at a word near `SUMMARY_MAX`; empty without a doc. */
export function summaryOf(blocks) {
  const first = blocks.find((block) => block.kind === 'paragraph');
  if (!first) return '';
  const text = first.spans
    .map((span) => span.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  const sentence = /^.+?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
  if (sentence.length <= SUMMARY_MAX) return sentence;
  return `${sentence.slice(0, sentence.lastIndexOf(' ', SUMMARY_MAX))}…`;
}

/** The members of a part the index lists: its inputs, models, outputs, properties and methods. */
const MEMBER_LISTS = ['inputs', 'models', 'outputs', 'properties', 'members', 'methods'];

/**
 * The docs' search index: every part the entries document, each of its members, and every example,
 * each with the first sentence of its doc or caption. The showcase places them by its topics.
 */
export function searchIndex(entries, topics) {
  const index = [];
  for (const entry of entries) {
    for (const part of entry.parts) {
      if (part.kind === 'reexport' && !part.doc) continue;
      index.push({ kind: 'part', name: part.name, partKind: part.kind, text: summaryOf(part.doc) });
      for (const list of MEMBER_LISTS) {
        for (const member of part[list] ?? []) {
          index.push({
            kind: 'member',
            name: member.name,
            part: part.name,
            text: summaryOf(member.doc ?? []),
          });
        }
      }
    }
  }
  for (const { topic, examples } of topics) {
    for (const example of examples) {
      index.push({
        kind: 'example',
        name: example.title,
        topic,
        id: example.id,
        text: summaryOf(example.caption),
      });
    }
  }
  return index;
}

/**
 * How many entries one typed array of the index holds. TypeScript checks an array literal against
 * a union element type in time that grows with the square of its length, and gave up (TS2590, "a
 * union type that is too complex") past about a thousand entries; chunks keep each check small.
 */
const SEARCH_INDEX_CHUNK = 400;

export function renderSearchIndex(index) {
  const chunks = [];
  for (let start = 0; start < index.length || start === 0; start += SEARCH_INDEX_CHUNK) {
    chunks.push(index.slice(start, start + SEARCH_INDEX_CHUNK));
  }
  const declarations = chunks
    .map(
      (chunk, i) =>
        `const CHUNK_${i}: readonly DocsSearchEntry[] = ${JSON.stringify(chunk, null, 2)};\n`,
    )
    .join('\n');
  const joined = chunks.map((_, i) => `...CHUNK_${i}`).join(', ');
  return `${HEADER}import type { DocsSearchEntry } from '../model';\n\n${declarations}\nexport const SEARCH_INDEX: readonly DocsSearchEntry[] = [${joined}];\n`;
}

// --- the kit's version ------------------------------------------------------------------------------

export { KIT_PACKAGE, KIT_VERSION_OUTPUT };

/** The kit's version as the showcase's top bar shows it, read from the published manifest. */
function renderKitVersion(root) {
  const { version } = JSON.parse(readFileSync(join(root, KIT_PACKAGE), 'utf8'));
  return renderKitVersionOf(version);
}

// --- the tutorial's files ---------------------------------------------------------------------

/** The tutorial's code: a folder per step that changes files, each file as the reader's app has it. */
export const TUTORIAL_DIR = `${SHOWCASE_APP}/pages/tutorial/steps`;
export const TUTORIAL_OUTPUT = `${SHOWCASE_APP}/docs/generated/tutorial.ts`;

/**
 * The files each step of the tutorial changes, by step folder (`06-pages`), each with its path in
 * the reader's app (`src/app/app.routes.ts`) and its text: what the tutorial's page shows and
 * copies. A step's folder holds the files it involves as they stand after it, the unchanged ones
 * its code needs included, so each folder compiles: they are real files of the showcase, which the
 * build type-checks and its specs render. A file is shown where its text differs from the same
 * file in an earlier step (`02-new-app` holds what `ng new` made, which no step shows).
 */
export function tutorialFiles(root) {
  const base = join(root, TUTORIAL_DIR);
  const steps = {};
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => byCodePoint(a.name, b.name))
      .flatMap((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
      );
  const folders = readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(byCodePoint);
  const before = new Map();
  for (const step of folders) {
    const dir = join(base, step);
    steps[step] = walk(dir)
      .filter((file) => !file.endsWith('.spec.ts'))
      .map((file) => ({
        path: relative(dir, file).split(sep).join('/'),
        text: readFileSync(file, 'utf8'),
      }))
      .filter(({ path, text }) => {
        const changed = before.get(path) !== text;
        before.set(path, text);
        return changed;
      });
  }
  return steps;
}

function renderTutorial(steps) {
  const data = JSON.stringify(steps, null, 2);
  return `${HEADER}import type { DocsTutorialFile } from '../model';

export const TUTORIAL_FILES: Readonly<Record<string, readonly DocsTutorialFile[]>> = ${data};
`;
}

/** The modules `docs:emit` writes, by path from the root, and the doc problems. */
export function generate(root) {
  const kit = extractKit(root);
  const files = new Map(
    kit.entries.map((entry) => [`${OUTPUT_DIR}/${entry.entry}.ts`, render(entry)]),
  );
  const { topics, problems } = extractExamples(root, kit);
  for (const { topic, examples } of topics) {
    files.set(`${EXAMPLES_OUTPUT_DIR}/${topic}.ts`, renderExamples(topic, examples));
  }
  if (existsSync(join(root, TUTORIAL_DIR))) {
    files.set(TUTORIAL_OUTPUT, renderTutorial(tutorialFiles(root)));
  }
  if (existsSync(join(root, TOPICS_FILE))) {
    files.set(SEARCH_INDEX_OUTPUT, renderSearchIndex(searchIndex(kit.entries, topics)));
  }
  if (existsSync(join(root, KIT_PACKAGE))) files.set(KIT_VERSION_OUTPUT, renderKitVersion(root));
  // A kit without the registry (a test's fixture) has no icon names to map.
  const icons = existsSync(join(root, ICON_REGISTRY)) ? iconGlyphsModule(root) : null;
  if (icons) files.set(ICON_GLYPHS_OUTPUT, icons.text);
  return { files, problems: [...kit.problems, ...problems, ...(icons?.problems ?? [])] };
}

/** The files now in the output folders, by path from the root. */
function present(root) {
  return [OUTPUT_DIR, EXAMPLES_OUTPUT_DIR].flatMap((folder) => {
    const dir = join(root, folder);
    return existsSync(dir) ? readdirSync(dir).map((name) => `${folder}/${name}`) : [];
  });
}

/** Writes what changed and removes what is no longer generated, so the folder is the output. */
export function writeDocs(root) {
  const { files, problems } = generate(root);
  const written = [];
  for (const [path, content] of files) {
    const file = join(root, path);
    // Unchanged files are left alone, so a watching dev server rebuilds only for a real change.
    if (existsSync(file) && readFileSync(file, 'utf8') === content) continue;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    written.push(path);
  }
  const removed = present(root).filter((path) => !files.has(path));
  for (const path of removed) rmSync(join(root, path));
  // With no examples there is no folder for them, as on a checkout before the first one.
  const examplesDir = join(root, EXAMPLES_OUTPUT_DIR);
  if (existsSync(examplesDir) && !readdirSync(examplesDir).length)
    rmSync(examplesDir, { recursive: true });
  return { written, removed, problems };
}

/** What `--check` finds: modules that differ, are missing or are extra, and doc problems. */
export function checkDocs(root) {
  const { files, problems } = generate(root);
  const stale = [];
  for (const [path, content] of files) {
    const file = join(root, path);
    if (!existsSync(file)) stale.push(`${path} is missing`);
    else if (readFileSync(file, 'utf8') !== content) stale.push(`${path} differs`);
  }
  for (const path of present(root)) {
    if (!files.has(path)) stale.push(`${path} is not generated`);
  }
  return { stale: stale.sort(), problems };
}

/** `--check`'s findings as the lines it prints; none when all is well. */
export function checkReport({ stale, problems }) {
  const list = (items) => items.map((item) => `  - ${item}`);
  return [
    ...(stale.length
      ? ['The committed docs are stale; run `npm run docs:emit`:', ...list(stale)]
      : []),
    ...(problems.length ? ['Doc problems:', ...list(problems)] : []),
  ];
}

function emit(root) {
  const { written, removed, problems } = writeDocs(root);
  const changes = [...written.map((p) => `wrote ${p}`), ...removed.map((p) => `removed ${p}`)];
  console.log(changes.length ? changes.join('\n') : 'The generated docs are up to date');
  if (problems.length) console.warn(checkReport({ stale: [], problems }).join('\n'));
}

/** Whether a change to `file`, relative to the library folder, can alter the API: a source file. */
export const changesKit = (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts');

/**
 * Whether a change to `file`, relative to the showcase's app folder, can alter an example's
 * snippet: a source file of the examples folder or a template or stylesheet there (`templateUrl`
 * and `styleUrl` files are snippet extras), or the shell's own source (`SHELL_EXTRA`) and its
 * template beside it (`app.html`). The generated modules, beside it in docs/, must not set the
 * watch off again.
 */
export const changesExamples = (file) =>
  file === SHELL_EXTRA.file ||
  file === SHELL_EXTRA.file.replace(/\.ts$/, '.html') ||
  file.split(/[\\/]/).slice(0, 3).join('/') === 'pages/tutorial/steps' ||
  (file.split(/[\\/]/)[0] === 'examples' &&
    (changesKit(file) || file.endsWith('.css') || file.endsWith('.html')));

/** Writes now and after every change to the kit's source or the examples, until stopped. */
function watchKit(root) {
  const run = () => {
    try {
      emit(root);
    } catch (error) {
      console.error(error);
    }
  };
  run();
  let timer;
  const watchFolder = (folder, relevant) => {
    watch(join(root, folder), { recursive: true }, (_event, file) => {
      // Specs are in no program the docs read; a kit's stylesheets and templates hold no API.
      if (!file || !relevant(file)) return;
      clearTimeout(timer);
      timer = setTimeout(run, 100); // an editor's save is often several events
    });
  };
  watchFolder(LIBRARY, changesKit);
  // The app folder, not the examples folder: that one may not exist yet.
  watchFolder(SHOWCASE_APP, changesExamples);
  console.log(`Watching ${LIBRARY} and ${EXAMPLES_DIR} for changes (Ctrl+C stops).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--check')) {
    const report = checkReport(checkDocs(ROOT));
    if (report.length) {
      console.error(report.join('\n'));
      process.exit(1);
    }
    console.log(
      'The committed docs match the kit and the examples, and every public part has its docs.',
    );
  } else if (args.includes('--watch')) {
    watchKit(ROOT);
  } else {
    emit(ROOT);
  }
}
