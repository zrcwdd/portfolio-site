/* Written by tools/pick-reels.mjs. Run that to change the episodes. */
import v63 from '../assets/reels/reel-63.mp4?url';
import p63 from '../assets/reels/reel-63.webp?url';
import v61 from '../assets/reels/reel-61.mp4?url';
import p61 from '../assets/reels/reel-61.webp?url';
import v60 from '../assets/reels/reel-60.mp4?url';
import p60 from '../assets/reels/reel-60.webp?url';
import v70 from '../assets/reels/reel-70.mp4?url';
import p70 from '../assets/reels/reel-70.webp?url';
import v69 from '../assets/reels/reel-69.mp4?url';
import p69 from '../assets/reels/reel-69.webp?url';

export const reels: { id: string; title: string; at: number; video: string; poster: string }[] = [
  { id: '63', title: "Episode 63", at: 28, video: v63, poster: p63 },
  { id: '61', title: "Episode 61", at: 28, video: v61, poster: p61 },
  { id: '60', title: "Episode 60", at: 22, video: v60, poster: p60 },
  { id: '70', title: "Episode 70", at: 34, video: v70, poster: p70 },
  { id: '69', title: "Episode 69", at: 28, video: v69, poster: p69 },
];
