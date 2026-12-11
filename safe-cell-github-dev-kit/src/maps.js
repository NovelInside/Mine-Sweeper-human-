import { southernBorder } from './maps/southern-border.js';

export const stages = [
  southernBorder,
  {
    name: '내륙 산악지대',
    region: '02 / 적국 내륙',
    desc: '국경을 넘어 적국 내륙의 산악 통로로 들어갑니다.',
    theme: 'rock',
    width: 7,
    height: 6,
    layout: [
      '.######',
      '.#...#.',
      '.#.#...',
      '..#..#.',
      '#...#..',
      '###.###',
    ],
    reinforce: 16,
  },
  {
    name: '수도 방어선',
    region: '03 / 수도 외곽',
    desc: '적국 수도 외곽의 마지막 방어선입니다.',
    theme: 'forest',
    width: 8,
    height: 8,
    layout: [
      '#######.',
      '#.#.....',
      '....###.',
      '.###..#.',
      '#....#..',
      '.##.#..#',
      '......##',
      '####.###',
    ],
    reinforce: 0,
  },
];
