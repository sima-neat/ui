import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { SHOWCASE_PAGES, pagePaths, writePages } from './pages-routes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The paths of the app's own routes in `app.routes.ts` that show a page (no redirect, no spread),
 * read from its source: a string, a constant of the file, or a template of those.
 */
function appRoutePages(file) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
  const consts = new Map();
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      consts.set(declaration.name.text, declaration.initializer);
    }
  }
  const text = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isIdentifier(node) && consts.has(node.text)) return text(consts.get(node.text));
    if (ts.isTemplateExpression(node)) {
      return (
        node.head.text + node.templateSpans.map((s) => text(s.expression) + s.literal.text).join('')
      );
    }
    assert.fail(`a route path this spec cannot read: ${node.getText(source)}`);
  };
  const property = (object, name) =>
    object.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(source) === name);
  return consts
    .get('routes')
    .elements.filter(ts.isObjectLiteralExpression)
    .filter((route) => !property(route, 'redirectTo'))
    .map((route) => text(property(route, 'path').initializer));
}

describe('SHOWCASE_PAGES', () => {
  it('is the showcase’s own pages in app.routes.ts', () => {
    assert.deepEqual(
      appRoutePages(join(ROOT, 'projects/showcase/src/app/app.routes.ts')),
      SHOWCASE_PAGES,
    );
  });
});

describe('pagePaths', () => {
  it('lists the showcase’s own pages, the groups, the categories and every topic', async () => {
    const [paths, { GROUPS }, { placedTopics }] = await Promise.all([
      pagePaths(ROOT),
      import('../projects/showcase/src/app/docs/topics.ts'),
      import('../projects/showcase/src/app/docs/docs-routes.ts'),
    ]);
    for (const page of SHOWCASE_PAGES) assert.ok(paths.includes(page), page);
    for (const path of ['theme', 'components', 'components/diagram']) {
      assert.ok(paths.includes(path), path);
    }
    for (const { path } of GROUPS.flatMap(placedTopics))
      assert.ok(paths.includes(path.slice(1)), path);
    assert.equal(new Set(paths).size, paths.length, 'no address twice');
  });

  it('leaves out the page examples’ lazy routes and the capture routes', async () => {
    const paths = await pagePaths(ROOT);
    assert.deepEqual(
      paths.filter((path) => /^(demo|capture)\//.test(path)),
      [],
    );
  });
});

describe('writePages', () => {
  const withBuild = (body) => {
    const dist = mkdtempSync(join(tmpdir(), 'pages-routes-'));
    try {
      writeFileSync(join(dist, 'index.html'), '<base href="/ui/">app');
      body(dist);
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  };

  it('writes the index as <path>.html for each path, and as 404.html', () => {
    withBuild((dist) => {
      writePages(dist, ['search', 'components', 'components/diagram/diagram']);
      for (const file of ['search', 'components', 'components/diagram/diagram', '404']) {
        assert.equal(readFileSync(join(dist, `${file}.html`), 'utf8'), '<base href="/ui/">app');
      }
    });
  });

  it('refuses a folder without index.html', () => {
    const dist = mkdtempSync(join(tmpdir(), 'pages-routes-'));
    try {
      assert.throws(() => writePages(dist, ['search']), /has no index\.html/);
      assert.ok(!existsSync(join(dist, '404.html')));
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });

  it('refuses, before writing anything, a path that is no address', () => {
    withBuild((dist) => {
      for (const bad of ['', '../outside', 'a//b', '/search', 'search/', 'a/./b']) {
        assert.throws(() => writePages(dist, ['search', bad]), /not an address/, bad);
      }
      assert.ok(!existsSync(join(dist, 'search.html')));
      assert.ok(!existsSync(join(dist, '404.html')));
    });
  });

  it('refuses a path whose page the build already has as a file', () => {
    withBuild((dist) => {
      mkdirSync(join(dist, 'tutorial'));
      writeFileSync(join(dist, 'tutorial/step.html'), 'a file of the build');
      assert.throws(() => writePages(dist, ['tutorial/step']), /already has tutorial\/step\.html/);
      assert.equal(readFileSync(join(dist, 'tutorial/step.html'), 'utf8'), 'a file of the build');
    });
  });
});
