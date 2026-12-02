import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ExampleCard } from './example-card';
import type { DocsExample } from './model';
import { FakeDocs, provideFakeDocs } from './docs.testing';

@Component({ selector: 'app-tones', template: '<p class="live-tones">Six tones</p>' })
class Tones {}

const EXAMPLE: DocsExample = {
  id: 'tones',
  title: 'Tones',
  component: Tones,
  caption: [{ kind: 'paragraph', spans: [{ kind: 'text', text: 'The six tones, in words.' }] }],
  shows: ['@sima-palette/ui#NeatTone', '@sima-palette/ui/badge#NeatBadge'],
  files: [{ name: 'tones.example.ts', code: [['text', 'export class Tones {}\n']] }],
};

describe('ExampleCard', () => {
  async function render(docs: FakeDocs, example: DocsExample = EXAMPLE) {
    TestBed.configureTestingModule({ providers: provideFakeDocs(docs) });
    const fixture = TestBed.createComponent(ExampleCard);
    fixture.componentRef.setInput('example', example);
    fixture.componentRef.setInput('topic', 'badge');
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('titles the example, captions it and renders it live', async () => {
    const host = await render(new FakeDocs(['NeatBadge']));
    const card = host.querySelector('article') as HTMLElement;

    expect(card.querySelector('h3')?.textContent?.trim()).toBe('Tones');
    expect(card.getAttribute('aria-labelledby')).toBe(card.querySelector('h3')?.id);
    expect(card.textContent).toContain('The six tones, in words.');
    expect(card.querySelector('app-live-area .live-tones')?.textContent).toBe('Six tones');
    expect(card.querySelector('app-live-area')?.getAttribute('data-unpadded')).toBe('false');
    expect(card.querySelector('app-live-area')?.getAttribute('data-width')).toBe('fill');
    expect(card.querySelector('app-snippet')).not.toBeNull();
  });

  it('hands over the rendered example, for the top bar’s Fit', async () => {
    TestBed.configureTestingModule({ providers: provideFakeDocs(new FakeDocs()) });
    const fixture = TestBed.createComponent(ExampleCard);
    fixture.componentRef.setInput('example', EXAMPLE);
    fixture.componentRef.setInput('topic', 'badge');
    await fixture.whenStable();

    expect(fixture.componentInstance.instance()).toBeInstanceOf(Tones);
  });

  it('gives an unpadded example a live area without the inset', async () => {
    const host = await render(new FakeDocs(), { ...EXAMPLE, unpadded: true });

    expect(host.querySelector('app-live-area')?.getAttribute('data-unpadded')).toBe('true');
    expect(host.querySelector('app-live-area .live-tones')).not.toBeNull();
  });

  it('links a page example to its route instead of rendering it, with its code', async () => {
    const host = await render(new FakeDocs(), { ...EXAMPLE, page: true });

    expect(host.querySelector('a[neatButton]')?.getAttribute('href')).toBe('/demo/badge/tones');
    expect(host.querySelector('app-live-area')).toBeNull();
    expect(host.querySelector('.live-tones')).toBeNull();
    expect(host.querySelector('app-snippet')).not.toBeNull();
  });

  it('says a code-only example is not rendered, and still shows its code', async () => {
    TestBed.configureTestingModule({ providers: provideFakeDocs(new FakeDocs()) });
    const fixture = TestBed.createComponent(ExampleCard);
    fixture.componentRef.setInput('example', { ...EXAMPLE, component: undefined });
    fixture.componentRef.setInput('topic', 'shell');
    await fixture.whenStable();
    const card = (fixture.nativeElement as HTMLElement).querySelector('article') as HTMLElement;

    expect(card.querySelector('app-live-area')).toBeNull();
    expect(card.textContent).toContain('Not rendered here');
    expect(card.querySelector('app-snippet')).not.toBeNull();
    expect(fixture.componentInstance.instance()).toBeNull();
  });

  it('links the parts it shows, wherever each is documented', async () => {
    const host = await render(new FakeDocs(['NeatBadge'], { NeatTone: '/theme/colors' }));
    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>('.shows a'));

    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['NeatTone', '/theme/colors#api-NeatTone'],
      ['NeatBadge', '/#api-NeatBadge'],
    ]);
  });
});
