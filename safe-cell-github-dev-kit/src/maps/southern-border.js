// Rows run north to south. A dot is safe and a hash is a persistent hazard.
export const southernBorder = {
  name: '남부 접경지',
  region: '01 / 버려진 농경지',
  desc: '끊어진 국경선 너머의 첫 전장.',
  theme: 'grass',
  art: 'southernBorder',
  reinforce: 12,
  x: 466,
  y: 523,
  layout: [
    '######.#####',
    '##...#.....#',
    '##.###.###.#',
    '##.....#...#',
    '#.##.#######',
    '#.##....#..#',
    '#..####.##.#',
    '##.........#',
    '#..##.######',
    '##..#....###',
  ],
};
