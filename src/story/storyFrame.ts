/**
 * Shared, mutable frame state between the GSAP scroll timeline (DOM) and the
 * Three.js scene. Writing here never triggers a React render: the 3D scene reads
 * these numbers inside useFrame, so scroll drives the camera and the basket
 * without re-rendering the tree on every pixel of scroll.
 */
export interface StoryFrame {
  /** 0 → basket dropped in place. */
  drop: number;
  /** 0 → empty basket, 1 → full arrangement of vegetables. */
  fill: number;
  /** -1 → camera wide, 1 → camera pushed in close. */
  camera: number;
  /** True while the 3D stage is on screen (pauses work when scrolled away). */
  visible: boolean;
}

export const storyFrame: StoryFrame = {
  drop: 0,
  fill: 0,
  camera: 0,
  visible: true
};

export function resetStoryFrame() {
  storyFrame.drop = 0;
  storyFrame.fill = 0;
  storyFrame.camera = 0;
  storyFrame.visible = true;
}
