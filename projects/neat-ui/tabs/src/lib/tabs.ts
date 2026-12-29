import {
  type AfterContentChecked,
  afterEveryRender,
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  contentChildren,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  model,
  NgZone,
  TemplateRef,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FocusKeyManager } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { BrnTabs, BrnTabsContent, BrnTabsTrigger } from '@spartan-ng/brain/tabs';
import { ɵhlm as hlm, ɵlistVariants as listVariants } from '@sima-palette/ui';

/**
 * Helm's tabs classes (`lib/ui/tabs`), copied because helm keeps them inline; the list's classes
 * come from helm's exported `listVariants`. tabs.spec checks that each copied string still appears
 * in the vendored helm, so a helm update that changes one fails until this table is reviewed.
 */
export const TABS_HELM_CLASSES = {
  /** `hlm-tabs.ts` */
  root: 'group/tabs flex gap-2 data-[orientation=horizontal]:flex-col',
  /** `hlm-tabs-trigger.ts`, in its four parts: base, line variant, active, and the underline. */
  trigger:
    "gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_neat-icon:not([class*='text-'])]:text-[length:--spacing(4)] focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring text-foreground/60 hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center whitespace-nowrap transition-all group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start focus-visible:ring-[3px] focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 [&_neat-icon]:pointer-events-none [&_neat-icon]:shrink-0",
  triggerLine:
    'group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent',
  triggerActive:
    'data-active:bg-background dark:data-active:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 data-active:text-foreground',
  triggerIndicator:
    'after:bg-foreground after:absolute after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] group-data-[orientation=horizontal]/tabs:after:h-0.5 group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-right-1 group-data-[orientation=vertical]/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100',
  /** `hlm-tabs-content.ts` */
  content: 'flex-1 text-sm outline-none',
} as const;

/**
 * Helm's line variant: the active tab is marked by an underline in the text color, which reaches
 * 3:1 on every surface. Helm's default variant marks it with a white fill on `--muted`, 1.10:1 on
 * white, too faint to show which tab is open.
 */
const LIST_CLASSES = listVariants({ variant: 'line' });

/**
 * The strip the tab list sits in: it scrolls sideways when the tabs do not fit, so the page never
 * does. The bottom padding holds the open tab's underline, which helm draws a pixel below the
 * list and a scroll container would otherwise cut off.
 */
const STRIP_CLASSES = 'overflow-x-auto pb-1';

/**
 * A tab: helm's trigger with the kit's focus ring. Helm's `ring-ring/50` is about 1.85:1 on white,
 * where a focus indicator needs 3:1; the kit draws full `--ring`. tabs.spec failed without it.
 */
const TRIGGER_CLASSES = hlm(
  TABS_HELM_CLASSES.trigger,
  TABS_HELM_CLASSES.triggerLine,
  TABS_HELM_CLASSES.triggerActive,
  TABS_HELM_CLASSES.triggerIndicator,
  'focus-visible:ring-ring',
);

/**
 * One tab of a `neat-tabs`, its panel in an `<ng-template>`.
 *
 * ```html
 * <neat-tab label="General" value="general">
 *   <ng-template>…</ng-template>
 * </neat-tab>
 * ```
 *
 * The panel's content is created only while the tab is open, and destroyed when another one opens,
 * unless the `neat-tabs` has `keepViews`.
 */
@Component({
  selector: 'neat-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class NeatTab {
  /** The text on the tab's trigger, which names the tab. */
  readonly label = input.required<string>();
  /** Identifies the tab in `neat-tabs`' `value`; unique within one `neat-tabs`. */
  readonly value = input.required<string>();
  /**
   * Turns the tab off: it is shown dimmed and cannot be opened, and the arrow keys skip it. The open
   * tab, turned off, gives way to the first enabled one.
   */
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * @internal The panel template, which `neat-tabs` renders while this tab is open; apps never
   * read it.
   */
  readonly content = contentChild.required(TemplateRef);
}

/**
 * Scrolls `strip` sideways just far enough to show `trigger` in full. Only the strip moves:
 * `scrollIntoView` would also scroll the page or pane to reach a tab below the fold, which a tab
 * set that is merely opening must not do.
 */
function reveal(trigger: HTMLElement, strip: HTMLElement): void {
  const tab = trigger.getBoundingClientRect();
  const view = strip.getBoundingClientRect();
  if (tab.left < view.left) {
    strip.scrollLeft -= view.left - tab.left;
  } else if (tab.right > view.right) {
    strip.scrollLeft += tab.right - view.right;
  }
}

/** Numbers the tabs' keys, so brain's ids, which it makes of them, are unique on a page. */
let nextTabKey = 0;

/**
 * Tabs that show one panel at a time, for views inside one page.
 *
 * ```html
 * <neat-tabs label="Channel settings" [(value)]="tab">
 *   <neat-tab label="Metadata" value="metadata">
 *     <ng-template>…</ng-template>
 *   </neat-tab>
 *   <neat-tab label="General" value="general">
 *     <ng-template>…</ng-template>
 *   </neat-tab>
 * </neat-tabs>
 * ```
 *
 * Use tabs for views that are not addresses, such as a dialog's sections. A page's route-linked
 * views are its rail item's `children` or links in its page nav, never tabs.
 *
 * The open tab is underlined. The tab list is named by `label`. When `value` names no tab or a
 * disabled one, or is unset, the first enabled tab is open, so the list stays reachable. `value`
 * stays as it is: the tab it names opens once it is there and enabled, unless the user has opened
 * another. While every tab is disabled, none is open.
 *
 * Focus in the tabs, on a tab or in its view, goes to the tab that opens, whoever opened it. Outside
 * the tabs it stays where it is.
 *
 * The arrow keys move to the next or previous tab and open it, skipping disabled tabs and wrapping.
 * Home and End jump to the ends. The open tab is the only tab stop.
 *
 * Every tab has a panel element, so each tab's `aria-controls` names one that exists. Only the open
 * tab's panel holds its content: the others are empty and `hidden`. With `keepViews`, a tab that has
 * been open keeps its content in its `hidden` panel.
 *
 * A panel taller than the space it has is for the surrounding page or pane to scroll, which keeps
 * one scroll context. The tab list is the one part that scrolls itself. Tabs that do not fit their
 * container's width, such as an aside's, scroll sideways and never wrap. The open tab is brought
 * into view when it changes.
 *
 * Two tab sets with the same values do not share element ids. A value with spaces ("Board 1")
 * works as any other, so `value` stays in the app's terms.
 */
@Component({
  selector: 'neat-tabs',
  imports: [BrnTabsTrigger, BrnTabsContent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [BrnTabs],
  host: { '[class]': 'rootClasses' },
  template: `
    <div #strip [class]="stripClasses">
      <div
        role="tablist"
        data-orientation="horizontal"
        aria-orientation="horizontal"
        data-variant="line"
        [attr.aria-label]="label()"
        [class]="listClasses"
      >
        @for (tab of tabs(); track tab.value(); let index = $index) {
          <button
            [brnTabsTrigger]="tabKeys().get(tab.value())!"
            [disabled]="tab.disabled()"
            [class]="triggerClasses"
            (keydown)="onKeydown($event, index)"
          >
            {{ tab.label() }}
          </button>
        }
      </div>
    </div>
    @for (tab of tabs(); track tab.value(); let index = $index) {
      <div #panel [brnTabsContent]="tabKeys().get(tab.value())!" [class]="contentClasses">
        @let visited = opened().has(tab.value());
        @if (index === openIndex() || (keepViews() && visited)) {
          <ng-container [ngTemplateOutlet]="tab.content()" />
        }
      </div>
    }
  `,
})
export class NeatTabs implements AfterContentChecked {
  // Brain's tabs are the host directive; its trigger and content directives give the tabs and
  // panels their roles, ids and labeling. Brain derives element ids from the tab keys alone
  // (`brn-tabs-label-<key>`) and puts them in ids and `aria-controls` as they are. The kit's keys
  // are a count over the page's tabs, so two tab sets with the same values do not share ids and a
  // value with spaces ("Board 1") is still a valid id.
  // Brain's lazy content always keeps a visited panel alive, so the kit puts the template in its
  // panel itself: the open tab's, and a visited tab's only with `keepViews`.
  // The tab list is the kit's own, not brain's `BrnTabsList`: that one reads the open tab at its
  // first key press only and then keeps a place of its own, so after a click the arrow keys went on
  // from the wrong tab, and it never sees tabs added or removed later.

  /** The open tab's `value`. */
  readonly value = model<string>();
  /** The tab list's accessible name. */
  readonly label = input.required<string>();

  protected readonly tabs = contentChildren(NeatTab);
  /**
   * Keeps a tab's view once the tab has been open: it stays rendered, in its `hidden` panel, while
   * another tab is open, and shows again as it was. Use it for tabs that one switches back and
   * forth and whose parts hold state or motion, such as gauges or charts, which would otherwise
   * start over on every visit. A tab not yet opened has no view, and a tab that leaves the set
   * forgets that it was opened. Which tabs have been open is tracked whether or not this is on, so
   * turning it on later keeps the tabs visited before: their views are made again, fresh, and kept
   * from then on. The views of kept tabs keep running while hidden, so leave it off
   * for a view that is costly to keep.
   */
  readonly keepViews = input(false, { transform: booleanAttribute });

  /**
   * The place of the tab shown open: the one `value` names if it is enabled, else the first enabled
   * one; -1 for none.
   */
  protected readonly openIndex = computed(() => {
    const tabs = this.tabs();
    const named = tabs.findIndex((tab) => tab.value() === this.value() && !tab.disabled());
    return named >= 0 ? named : tabs.findIndex((tab) => !tab.disabled());
  });
  /**
   * The key brain knows each tab by, for its `value`, as the drawn tabs are tracked by it. So a tab
   * keeps its key, and its view shown, when it changes places or an app's poll gives a new
   * `neat-tab` for it. Brain also keeps every key it was ever given for a tab still drawn.
   */
  protected readonly tabKeys = linkedSignal<string[], ReadonlyMap<string, string>>({
    source: () => this.tabs().map((tab) => tab.value()),
    computation: (values, previous) =>
      new Map(
        values.map((value) => [value, previous?.value.get(value) ?? `neat-tab-${++nextTabKey}`]),
      ),
  });
  /**
   * The values of the tabs that have been open, pruned to those still in the set. It is read by
   * every panel, so it follows the open tab whether or not `keepViews` is on.
   */
  protected readonly opened = linkedSignal<
    { values: string[]; open: string | undefined },
    ReadonlySet<string>
  >({
    source: () => ({
      values: this.tabs().map((tab) => tab.value()),
      open: this.tabs()[this.openIndex()]?.value(),
    }),
    computation: ({ values, open }, previous) => {
      const kept = [...(previous?.value ?? [])].filter((value) => values.includes(value));
      return new Set(open === undefined ? kept : [...kept, open]);
    },
  });
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  private readonly triggers = viewChildren(BrnTabsTrigger);
  private readonly panels = viewChildren<ElementRef<HTMLElement>>('panel');
  private readonly directionality = inject(Directionality);
  /** Moves the focus along the tabs; brain's trigger opens its tab as it takes the focus. */
  private readonly keys = new FocusKeyManager(this.triggers, inject(Injector))
    .withVerticalOrientation(false)
    .withHomeAndEnd()
    .withPageUpDown()
    .withWrap();
  protected readonly rootClasses: string = TABS_HELM_CLASSES.root;
  protected readonly stripClasses: string = STRIP_CLASSES;
  protected readonly listClasses: string = LIST_CLASSES;
  protected readonly triggerClasses: string = TRIGGER_CLASSES;
  protected readonly contentClasses: string = TABS_HELM_CLASSES.content;

  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** The tab last drawn open, and its value then. */
  private drawn: { tab: NeatTab; value: string } | undefined;
  /** What had the focus in the tabs as this render began, and the panel it was in, if any. */
  private focused: { element: HTMLElement; panel: HTMLElement | undefined } | null = null;

  constructor() {
    const tabs = inject(BrnTabs);
    // After render, not in a plain effect: tabs a template creates (`@for` over `neat-tab` with
    // bound inputs) have no `value` until the template's first update, and a plain effect runs before.
    afterRenderEffect(() => {
      const open = this.openIndex();
      const value = this.tabs()[open]?.value();
      tabs.activeTab.set(value === undefined ? undefined : this.tabKeys().get(value));
      const trigger: HTMLElement | undefined = this.triggers()[open]?.elementRef.nativeElement;
      if (trigger) {
        reveal(trigger, this.strip().nativeElement);
      }
    });
    // An app may set `value` on the component itself, which has the hook below not run.
    effect(() => {
      this.value();
      untracked(() => this.noteFocus());
    });
    // Every render, not only those that change the open tab, so that a note is for one render only.
    afterEveryRender(() => {
      const { focused, drawn } = this;
      const tab = this.tabs()[this.openIndex()];
      this.focused = null;
      this.drawn = tab && { tab, value: tab.value() };
      if (focused) this.keepFocus(focused, drawn, this.drawn);
    });
    // Brain's output lives on this same host, so the subscription ends with it.
    tabs.tabActivated.subscribe((key) => {
      const tab = this.tabs().find((tab) => this.tabKeys().get(tab.value()) === key);
      if (tab) {
        this.value.set(tab.value());
      }
    });
  }

  ngAfterContentChecked(): void {
    this.noteFocus();
  }

  /**
   * Notes what has the focus in the tabs before they are drawn, since drawing them can drop it to
   * the page. A second check in the same render, which finds it dropped already, keeps the note.
   *
   * A render is synchronous, so a note still there a microtask later is of a check that no render
   * followed (an app's `detectChanges()`), and goes. The microtask is queued outside Angular's zone:
   * inside, it would bring on the next check, which would queue another.
   */
  private noteFocus(): void {
    const element = this.document.activeElement as HTMLElement | null;
    if (!element || !this.host.contains(element)) return;
    const panel = this.panels().find(({ nativeElement }) => nativeElement.contains(element));
    const note = { element, panel: panel?.nativeElement };
    this.focused = note;
    this.zone.runOutsideAngular(() =>
      queueMicrotask(() => {
        if (this.focused === note) this.focused = null;
      }),
    );
  }

  /**
   * Keeps the focus in the tabs once they are drawn. It goes to the open tab when that is another
   * than before or when the tab or view it was in is gone, and back to its element when that only
   * changed places. What the app focused meanwhile keeps it, and a control the app removed from the
   * open view is the app's to follow up.
   */
  private keepFocus(
    { element, panel }: NonNullable<typeof this.focused>,
    before: typeof this.drawn,
    now: typeof this.drawn,
  ): void {
    const active = this.document.activeElement;
    if (active && active !== this.document.body && active !== element) return;
    const open = this.openIndex();
    const trigger: HTMLElement | undefined = this.triggers()[open]?.elementRef.nativeElement;
    // A new `neat-tab` for the same value draws its view anew in the same panel.
    const stays = panel
      ? panel === this.panels()[open]?.nativeElement &&
        (element.isConnected || before?.tab === now?.tab)
      : element === trigger ||
        (before?.value === now?.value && element.isConnected && !element.matches(':disabled'));
    const target = stays ? element : trigger;
    if (target !== active) target?.focus({ preventScroll: true });
  }

  /** Moves from the tab at `index`, which has the focus, however it got it: a key, a click or Tab. */
  protected onKeydown(event: KeyboardEvent, index: number): void {
    this.keys.withHorizontalOrientation(this.directionality.value).updateActiveItem(index);
    this.keys.onKeydown(event);
  }
}
