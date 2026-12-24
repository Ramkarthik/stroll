// The camera looks down local -Z. The shopper model faces local +Z.
export class Steering {
  angle: number;
  heading: number;
  looking = false;
  private turn = 0;

  constructor(initialAngle: number) {
    this.angle = this.heading = initialAngle;
  }

  // Apply the turn once per key combination. Reapplying it to the rotating
  // camera every frame would make a held side or reverse key trace a circle.
  steer(right: number, forward: number) {
    if (!right && forward >= 0) {
      // Releasing a turn or continuing forward commits the new direction.
      this.release();
      return;
    }
    const nextTurn = Math.atan2(right, forward);
    this.heading += this.turn - nextTurn;
    this.turn = nextTurn;
  }

  release() {
    this.turn = 0;
  }

  face(shopperYaw: number) {
    if (!this.looking) this.heading = shopperYaw - Math.PI;
  }

  advance(dt: number) {
    // Take the short arc even when a route crosses the -π / π boundary.
    const delta = this.heading - this.angle;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.angle += turn * (1 - Math.exp(-10 * dt));
    return this.angle;
  }
}
