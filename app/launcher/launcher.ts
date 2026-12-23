/**
 * Prop types for the Launcher's components. They match the Launcher's `WidgetPublished` and
 * `TodoCreated` events. This file writes them out because the package that defines those events
 * depends on this package, and this package must not depend back on it.
 */

/**
 * What each kind of widget has: its id, its title and where its card leads.
 *
 * @public
 */
export interface WidgetBase {
  /** The SERVICE's own stable id for this widget. */
  id: string;
  title: string;
  /** Where its card leads. Left out, the SERVICE's dashboard, on the hostname the page is on. */
  link?: string;
}

/** A stat widget's body: one big value, with its unit and its label where it has them. */
export interface StatData {
  value: number | string;
  unit?: string;
  label?: string;
}

/** A list widget's body: rows of a label, each with a value and a link where it has them. */
export interface ListData {
  items: { label: string; value?: string; href?: string }[];
}

/** A link widget's body: one button to somewhere. */
export interface LinkData {
  href: string;
  label: string;
}

/** A status widget's body: OK, Warning, Error or Not known, with a message where it has one. */
export interface StatusData {
  state: 'ok' | 'warning' | 'error' | 'unknown';
  message?: string;
}

/** A chart widget's body: a line or bars for each named series. */
export interface ChartData {
  type: 'line' | 'bar';
  series: { name: string; points: { x: number | string; y: number }[] }[];
}

/** A SERVICE's widget on the Launcher, as MagiciansWidgetCard shows it: one of five kinds. */
export type Widget =
  | (WidgetBase & { kind: 'stat'; data: StatData })
  | (WidgetBase & { kind: 'list'; data: ListData })
  | (WidgetBase & { kind: 'link'; data: LinkData })
  | (WidgetBase & { kind: 'status'; data: StatusData })
  | (WidgetBase & { kind: 'chart'; data: ChartData });

/** A to-do on the Launcher's to-do panel: what it asks, of whom, in which PROJECT and where. */
export interface Todo {
  id: string;
  title: string;
  /** A person, by their token `sub`, or a group as written in Users & Roles. */
  for: { person: string } | { group: string };
  project: string;
  link: string;
}

/**
 * How hard a SERVICE works against what it may use: the card shows only `high`.
 *
 * @public
 */
export type ResourceLevel = 'low' | 'medium' | 'high';

/**
 * What a person needs to know about a SERVICE's state: on, on its way, off, or something is wrong.
 * A copy of the `ServiceState` that a SERVICE's events carry, from a package that sits above ui.
 *
 * @public
 */
export type ServiceState = 'running' | 'starting' | 'stopped' | 'broken';

/** A SERVICE in a PROJECT, as MagiciansServiceCard shows it. */
export interface ServiceInfo {
  name: string;
  project: string;
  state: ServiceState;
  /** Only meaningful while the SERVICE runs. Absent when nothing measures it. */
  cpu?: ResourceLevel;
  memory?: ResourceLevel;
  description?: string;
  icon?: string;
  /** The SERVICE's dashboard. Without one the card has no link. */
  dashboard?: string;
  /** The SERVICE's other apps, such as authentik's admin, each of which opens in a new tab. */
  links?: { title: string; url: string }[];
  /**
   * What runs it, for the Professional presentation, which Working mirrors: its image names,
   * ports and containers, and while it runs, when it started (ISO 8601), for its uptime. Each is
   * absent when nothing reports it.
   */
  images?: string[];
  ports?: number[];
  containers?: string[];
  runningSince?: string;
  /** The widget that the SERVICE provides, which its card shows. */
  widget?: Widget;
}

/**
 * An app or a package of a catalog, as MagiciansAppCard and MagiciansPackageCard show it. The app
 * that shows the catalog decides each of these.
 */
export interface CatalogItem {
  name: string;
  description: string;
  status: 'available' | 'installed';
  /** Where it comes from: an Open Source Package, or Our Package. */
  source: 'open-source' | 'ours';
  /** Whether the card is marked Includes Payments. */
  payments?: boolean;
  /** Whether the card is marked Includes AI Features. */
  ai?: boolean;
  /** Its icon. With none, the card shows one for its kind. */
  icon?: string;
  version?: string;
  /** What the card's button does, Install unless it says otherwise. */
  action?: string;
}
