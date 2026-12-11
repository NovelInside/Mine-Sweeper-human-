// Rows run north to south. A dot is safe and a hash is a persistent hazard.
export const southernBorder = {
  name: '남부 국경',
  region: '01 / 육상 국경',
  desc: '남쪽 육상 국경에서 출발합니다. 안전한 칸에 도착하면 같은 포로가 다음 명령을 기다립니다.',
  theme: 'grass',
  art: 'southernBorder',
  reinforce: 12,
  x: 466,
  y: 523,
  width: 5,
  height: 5,
  layout: [
    '###.#',
    '#...#',
    '##.##',
    '##.##',
    '##.##',
  ],
};
