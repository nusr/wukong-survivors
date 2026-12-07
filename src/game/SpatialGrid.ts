interface Point {
  x: number;
  y: number;
}

// Offset keeps negative cell coordinates positive when packed into one number
const CELL_OFFSET = 1 << 15;

/**
 * Uniform grid for broad-phase proximity queries. Rebuild it once per frame
 * and query it many times instead of testing every pair of objects.
 */
export class SpatialGrid<T> {
  private cells = new Map<number, T[]>();

  constructor(
    private readonly cellSize: number,
    private readonly getPosition: (item: T) => Point,
  ) {}

  private key(cx: number, cy: number): number {
    return (cx + CELL_OFFSET) * (CELL_OFFSET * 2) + (cy + CELL_OFFSET);
  }

  private cellOf(value: number): number {
    return Math.floor(value / this.cellSize);
  }

  public rebuild(items: readonly T[]): void {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
    }
    for (const item of items) {
      const { x, y } = this.getPosition(item);
      const key = this.key(this.cellOf(x), this.cellOf(y));
      const bucket = this.cells.get(key);
      if (bucket) {
        bucket.push(item);
      } else {
        this.cells.set(key, [item]);
      }
    }
  }

  /**
   * Visit every item whose position is strictly within `radius` of (x, y).
   * Return `true` from the callback to stop the query early.
   */
  public forEachInRange(
    x: number,
    y: number,
    radius: number,
    callback: (item: T) => boolean | void,
  ): void {
    const radiusSq = radius * radius;
    const minX = this.cellOf(x - radius);
    const maxX = this.cellOf(x + radius);
    const minY = this.cellOf(y - radius);
    const maxY = this.cellOf(y + radius);

    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket) continue;
        for (const item of bucket) {
          const pos = this.getPosition(item);
          const dx = pos.x - x;
          const dy = pos.y - y;
          if (dx * dx + dy * dy < radiusSq && callback(item) === true) {
            return;
          }
        }
      }
    }
  }
}
