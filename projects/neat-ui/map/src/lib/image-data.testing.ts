/**
 * jsdom has no `ImageData`: a stand-in with the browser's constructor and its check that the data
 * holds four bytes for every pixel. Specs put it in place with `vi.stubGlobal('ImageData', …)`.
 */
export class FakeImageData {
  constructor(
    readonly data: Uint8ClampedArray,
    readonly width: number,
    readonly height: number,
  ) {
    if (data.length !== 4 * width * height)
      throw new RangeError('The data is not 4 × width × height');
  }
}
