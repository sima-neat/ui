/*
 * The loop the traffic of the map's examples drives (`traffic.ts`), round a block in the middle of
 * the showcase's area: the lines OpenStreetMap draws its roads along, each way of a divided road
 * its own, in the direction traffic drives, as longitude, latitude pairs in degrees.
 *
 * Routed once over the roads of the OpenStreetMap extract the showcase's tiles were cut from
 * (`public/map/showcase.pmtiles`), along their one-way directions, and thinned to the points that
 * keep the line within 0.3 m of the road's. Map data © OpenStreetMap contributors, under the Open
 * Database License (ODbL).
 */

/** The loop, back to where it starts: the last point joins the first. */
export const LOOP = new Float64Array([
  9.188139, 48.773885, 9.188506, 48.774102, 9.18868, 48.774264, 9.188716, 48.774316, 9.188717,
  48.774373, 9.188725, 48.774417, 9.188781, 48.774515, 9.188882, 48.774732, 9.188718, 48.774702,
  9.188549, 48.774678, 9.188435, 48.774641, 9.186747, 48.773928, 9.186594, 48.773871, 9.185759,
  48.774364, 9.185519, 48.774529, 9.185428, 48.774424, 9.185372, 48.774371, 9.186589, 48.773635,
  9.186785, 48.773494, 9.18687, 48.773477, 9.186953, 48.773441, 9.187026, 48.773424, 9.187087,
  48.773416, 9.187192, 48.773424, 9.187294, 48.773455, 9.187634, 48.773627,
]);
