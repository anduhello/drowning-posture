import assert from 'node:assert/strict';
import { evaluatePosture, measurePose } from './postureMath.js';

function pose(scale = 1, slouch = 0, shoulderTilt = 0) {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  const apply = (index, x, y) => { points[index] = { x: 0.5 + (x - 0.5) * scale, y: 0.5 + (y - 0.5) * scale, z: 0, visibility: 1 }; };
  apply(0, 0.5, 0.27 + slouch);
  apply(2, 0.47, 0.32 + slouch);
  apply(5, 0.53, 0.32 + slouch);
  apply(7, 0.45, 0.35 + slouch);
  apply(8, 0.55, 0.35 + slouch);
  apply(11, 0.4, 0.53 + shoulderTilt);
  apply(12, 0.6, 0.53 - shoulderTilt);
  apply(15, 0.37, 0.76);
  apply(16, 0.63, 0.76);
  return points;
}

const baseline = measurePose(pose());
const movedCloser = measurePose(pose(1.35));
const slouched = measurePose(pose(1, 0.105));
const tilted = measurePose(pose(1, 0, 0.055));

assert.ok(Math.abs(baseline.verticalRatio - movedCloser.verticalRatio) < 0.001, '垂直比例应不受前后距离影响');
assert.ok(Math.abs(baseline.horizontalRatio - movedCloser.horizontalRatio) < 0.001, '水平比例应不受前后距离影响');
assert.ok(evaluatePosture(slouched, baseline).score < 70, '持续低头应被判断为不良体态');
assert.ok(evaluatePosture(tilted, baseline).reasons.includes('双肩不平衡'), '明显肩线倾斜应被识别');
console.log('postureMath: 4 checks passed');
