import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatPage, NeatPageNav, type NeatPageNavGroup } from '@sima-palette/ui';

const PAGE_NAV: readonly NeatPageNavGroup[] = [
  {
    label: 'Views',
    items: [
      { label: 'Overview', path: '/demo/page/overview' },
      { label: 'Details', path: '/demo/page/details' },
    ],
  },
  {
    label: 'Details',
    items: [
      { label: 'Network', path: '/demo/page/details/network' },
      { label: 'Storage', path: '/demo/page/details/storage' },
    ],
  },
];

/**
 * The second view of the page nav: a route of its own, so the list is declared again, and its open
 * link follows the route.
 *
 * Network and Storage are routes nested under this one, which keep this example rendered. Of the
 * links whose path the route is under, the longest is the open one. So on `…/details/network` it is
 * Network, not Details.
 *
 * The list stays where it is when the view changes, beside the body. It has no filter here, which
 * is the default.
 *
 * @page
 */
@Component({
  selector: 'app-details',
  imports: [NeatPage, NeatPageNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-details.example.html',
})
export class Details {
  protected readonly pageNav = PAGE_NAV;
}
