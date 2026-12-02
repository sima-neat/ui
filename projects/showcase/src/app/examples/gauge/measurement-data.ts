/**
 * A made-up reply's current speed in tokens per second, a reading every `READING_MS`: it climbs as
 * the reply gets going and wanders around 24 for the 4 s the reply takes.
 */
export const MEASURED_SPEEDS: readonly number[] = [
  6.4, 14.8, 20.5, 23.1, 24.6, 23.8, 25.2, 24.1, 22.7, 23.9, 25.6, 24.8, 23.2, 24.4, 25.1, 24.0,
];

/** How often the made-up reply's current speed is read, in ms. */
export const READING_MS = 250;

/** The reply's average speed, which an app gets once the reply ends: here, the readings' mean. */
export const MEASURED_AVERAGE =
  MEASURED_SPEEDS.reduce((sum, speed) => sum + speed, 0) / MEASURED_SPEEDS.length;
