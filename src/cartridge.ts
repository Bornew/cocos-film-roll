const sheet = '/assets/roll-labels-2026-2QeEG1EQ.png'

// Both printed rolls share one sheet. The 700px mouth is centred at x=525.
export const cartridge = {
  sheet,
  offset: { coco: 0, fuzzy: 606 },
  width: 904,
  height: 492,
  x: 46,
  y: 196,
  // Stop at the mouth so the moving film leader can slide underneath.
  outline: 'M115 329 H62 Q51 329 50 340 Q43 425 50 517 Q51 528 61 528 H115 ' +
    'Q115 628 125 659 Q130 685 151 685 H171 L175 688 H875 L880 685 H902 ' +
    'Q928 685 933 646 C947 550 947 297 930 222 Q926 196 902 196 H879 L877 198 ' +
    'H175 L173 196 H151 Q127 196 123 222 Q116 258 115 329 Z',
}
