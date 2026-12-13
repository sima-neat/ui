import type { NeatBevObject } from '@sima-palette/ui/bev';
import { describe, expect, it } from 'vitest';

import { footprint } from './footprint';
import { neatMapObjectsFromBev, neatMapTransformFromBev } from './from-bev';
import type { NeatMapPose, NeatMapTransform } from './model';

/** Meters in a degree of latitude, the footprints' local approximation. */
const PER_DEGREE = 111320;
const AT = { lat: 48.7739, lon: 9.1874 };
const perLon = PER_DEGREE * Math.cos((AT.lat * Math.PI) / 180);

const apply = ([a, b, c, d, e, f]: NeatMapTransform, x: number, y: number) => ({
  lon: a * x + c * y + e,
  lat: b * x + d * y + f,
});

const box = (over: Partial<NeatBevObject> = {}): NeatBevObject => ({
  x: 0,
  y: 0,
  yaw: 0,
  length: 4.6,
  width: 1.9,
  label: 'car',
  ...over,
});

describe('neatMapTransformFromBev', () => {
  it('takes forward to the north at bearing 0, and left to the west', () => {
    const transform = neatMapTransformFromBev({ ...AT, bearing: 0 });
    const ahead = apply(transform, 10, 0);
    expect((ahead.lat - AT.lat) * PER_DEGREE).toBeCloseTo(10, 9);
    expect(ahead.lon).toBeCloseTo(AT.lon, 12);
    const left = apply(transform, 0, 10);
    expect((left.lon - AT.lon) * perLon).toBeCloseTo(-10, 9);
    expect(left.lat).toBeCloseTo(AT.lat, 12);
  });

  it('takes forward to the east at bearing 90, and left to the north', () => {
    const transform = neatMapTransformFromBev({ ...AT, bearing: 90 });
    const ahead = apply(transform, 10, 0);
    expect((ahead.lon - AT.lon) * perLon).toBeCloseTo(10, 9);
    expect((ahead.lat - AT.lat) * PER_DEGREE).toBeCloseTo(0, 9);
    const left = apply(transform, 0, 10);
    expect((left.lat - AT.lat) * PER_DEGREE).toBeCloseTo(10, 9);
  });

  it('puts the vehicle itself at its pose, the transform laid out as a canvas’s', () => {
    const transform = neatMapTransformFromBev({ ...AT, bearing: 33 });
    expect(transform).toHaveLength(6);
    expect(transform.slice(4)).toEqual([AT.lon, AT.lat]);
  });
});

describe('neatMapObjectsFromBev', () => {
  const pose: NeatMapPose = { ...AT, bearing: 30 };

  it('places each object where the transform puts its center', () => {
    const objects = [box({ x: 12, y: -3 }), box({ x: -5, y: 7 })];
    const transform = neatMapTransformFromBev(pose);
    neatMapObjectsFromBev(objects, pose).forEach((placed, i) => {
      const at = apply(transform, objects[i].x, objects[i].y);
      expect(placed.lon).toBe(at.lon);
      expect(placed.lat).toBe(at.lat);
    });
  });

  it('turns an object by the pose: its bearing the pose’s less its yaw, held to 0 to 360', () => {
    const bearings = neatMapObjectsFromBev(
      [box(), box({ yaw: Math.PI / 2 }), box({ yaw: -Math.PI / 2 }), box({ yaw: 2 * Math.PI })],
      pose,
    ).map((placed) => placed.bearing);
    expect(bearings).toEqual([
      expect.closeTo(30, 9),
      expect.closeTo(300, 9),
      expect.closeTo(120, 9),
      expect.closeTo(30, 9),
    ]);
  });

  it('draws an object on the map where the bird’s-eye view’s rectangle lies, turned by the pose', () => {
    const object = box({ x: 15, y: 4, yaw: 0.4 });
    const [placed] = neatMapObjectsFromBev([object], pose);
    const transform = neatMapTransformFromBev(pose);
    // The view's front-left corner: half the length along the yaw, half the width to its left.
    const forward = [Math.cos(object.yaw), Math.sin(object.yaw)];
    const leftOf = [-forward[1], forward[0]];
    const corner = apply(
      transform,
      object.x + (forward[0] * object.length) / 2 + (leftOf[0] * object.width) / 2,
      object.y + (forward[1] * object.length) / 2 + (leftOf[1] * object.width) / 2,
    );
    const [frontLeft] = footprint(placed).ring;
    // Within a millimeter on the ground.
    expect(Math.abs(frontLeft[0] - corner.lon) * perLon).toBeLessThan(0.001);
    expect(Math.abs(frontLeft[1] - corner.lat) * PER_DEGREE).toBeLessThan(0.001);
  });

  it('keeps the id, label, text and size, and gives no id or text where the view has none', () => {
    const [tracked, plain] = neatMapObjectsFromBev(
      [box({ id: 'track 7', text: '0.91', label: 'truck', length: 9, width: 2.5 }), box()],
      pose,
    );
    expect(tracked).toMatchObject({
      id: 'track 7',
      text: '0.91',
      label: 'truck',
      length: 9,
      width: 2.5,
    });
    expect(plain).not.toHaveProperty('id');
    expect(plain).not.toHaveProperty('text');
    expect(Object.keys(plain).sort()).toEqual(
      ['bearing', 'label', 'lat', 'length', 'lon', 'width'].sort(),
    );
  });

  it('gives positions that are no number for a pose that is none, and throws nothing', () => {
    const [placed] = neatMapObjectsFromBev([box({ x: 3 })], { lat: NaN, lon: 9, bearing: 0 });
    expect(Number.isNaN(placed.lat)).toBe(true);
    expect(neatMapObjectsFromBev([], pose)).toEqual([]);
  });
});
