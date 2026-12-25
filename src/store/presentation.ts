import * as T from "three";
import type { Product } from "./layout";
import type { Person } from "./people";
import { sample } from "./sample";

// The avatars share a Mixamo rig with local +X along the bones.
function basis(x: T.Vector3, z: T.Vector3) {
  const y = new T.Vector3().crossVectors(z, x).normalize();
  const normal = new T.Vector3().crossVectors(x, y);
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, normal),
  );
}

// Elbow near the ribs, forearm angled across the body. Build both endpoints
// in torso space so the hand can stay upright as the elbow bends.
function hold(raised: boolean, upright: boolean) {
  const upper = (
    raised
      ? new T.Vector3(-0.26, -0.94, 0.22)
      : new T.Vector3(-0.22, -0.97, 0.07)
  ).normalize();
  const fore = (
    raised ? new T.Vector3(0.25, 0.29, 0.92) : new T.Vector3(0.38, -0.19, 0.9)
  ).normalize();
  const arm = basis(upper, new T.Vector3().crossVectors(fore, upper));
  const elbow = basis(
    fore,
    upright ? new T.Vector3(0.6, 1, 0) : new T.Vector3(-0.6, 1, 0),
  );
  const wrist = upright
    ? basis(
        new T.Vector3(0.58, raised ? 0.09 : -0.02, 0.81).normalize(),
        new T.Vector3(0, 1, 0),
      )
    : new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -0.94);
  return {
    arm,
    elbow: arm.clone().invert().multiply(elbow),
    hand: elbow.clone().invert().multiply(wrist),
    wrist,
  };
}

export function presentation(actor: Person, product: Product) {
  const joints: {
    bone: T.Object3D;
    target: T.Quaternion;
    original: T.Quaternion;
  }[] = [];
  function joint(name: string, target: T.Quaternion) {
    const bone = actor.group.getObjectByName("mixamorigRight" + name)!;
    joints.push({ bone, target, original: bone.quaternion.clone() });
    return bone;
  }
  const shoulder = new T.Quaternion();
  const arm = joint("Arm", shoulder);
  const prop = sample(product);
  const brush = prop.hold === "brush";
  const upright = prop.hold !== "palm";
  const rest = hold(false, upright);
  const raised = hold(true, upright);
  const elbow = new T.Quaternion();
  const wrist = new T.Quaternion();
  joint("ForeArm", elbow);
  const hand = joint("Hand", wrist);
  // Wrap the fingers around handles and bottles, cup wider items from below.
  const curl = brush
    ? [1.21, 1.55, 1.1]
    : upright
      ? [0.77, 0.98, 0.7]
      : [0.04, 0.34, 0.3];
  for (const [i, finger] of ["Index", "Middle", "Ring", "Pinky"].entries()) {
    joint(
      "Hand" + finger + "1",
      new T.Quaternion().setFromEuler(new T.Euler(0, (i - 1) * 0.065, curl[0])),
    );
    joint(
      "Hand" + finger + "2",
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), curl[1]),
    );
    joint(
      "Hand" + finger + "3",
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), curl[2]),
    );
  }
  joint(
    "HandThumb1",
    upright
      ? new T.Quaternion().setFromEuler(
          new T.Euler(1.7, -0.1, brush ? 0.86 : 1.1, "ZYX"),
        )
      : new T.Quaternion(0.72, 0.16, 0.32, 0.59).normalize(),
  );
  if (upright) {
    joint(
      "HandThumb2",
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -0.27),
    );
    joint(
      "HandThumb3",
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -0.53),
    );
  }
  hand.add(prop.group);
  const facing = new T.Quaternion().setFromEuler(
    new T.Euler(0.03, -0.28, brush ? -0.29 : upright ? -0.12 : 0),
  );
  prop.group.quaternion.copy(rest.wrist).invert().multiply(facing);
  // Tilt the package about the grip, not its base.
  if (upright) {
    const grip = brush
      ? new T.Vector3(0.088, 0.028, 0)
      : new T.Vector3(0.083, 0.045, 0);
    prop.group.position
      .set(0, brush ? -0.097 : -0.068, 0)
      .applyQuaternion(prop.group.quaternion)
      .add(grip);
  } else prop.group.position.set(0.075, 0.018, -0.009);
  let elapsed = 0;
  const parent = new T.Quaternion();
  const body = new T.Quaternion();
  return {
    actor,
    product,
    // Restore the mixer pose before the next animation update, even if a
    // track is constant and Three skips writing it on the next frame.
    restore() {
      for (const joint of joints) joint.bone.quaternion.copy(joint.original);
    },
    pose(dt: number) {
      elapsed += dt;
      const amount = T.MathUtils.smootherstep(elapsed, 0, 0.52);
      arm.parent!.getWorldQuaternion(parent);
      actor.group.getWorldQuaternion(body);
      // One small gesture for a new item, then settle back into the hold.
      // The animated shoulder continues to carry the hand with the torso.
      const lift =
        T.MathUtils.smootherstep(elapsed, 0.32, 1.04) *
        (1 - T.MathUtils.smootherstep(elapsed, 1.45, 2.65));
      shoulder
        .copy(rest.arm)
        .slerp(raised.arm, lift)
        .premultiply(body)
        .premultiply(parent.invert());
      elbow.copy(rest.elbow).slerp(raised.elbow, lift);
      wrist.copy(rest.hand).slerp(raised.hand, lift);
      for (const { bone, target, original } of joints) {
        original.copy(bone.quaternion);
        bone.quaternion.slerp(target, amount);
      }
      prop.group.scale.setScalar(T.MathUtils.smootherstep(amount, 0.46, 0.96));
    },
    dispose: () => prop.dispose(),
  };
}
