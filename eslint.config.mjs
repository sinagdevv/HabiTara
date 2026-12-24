import next from 'eslint-config-next';

const config = [
  ...next,
  { ignores: ['.next/**', '.next-dev/**', '.evidence/**', 'node_modules/**', 'scripts/**'] },
  { rules: { 'react-hooks/set-state-in-effect': 'off', 'react-hooks/refs': 'off', 'react-hooks/purity': 'off', 'react-hooks/immutability': 'off' } },
];
export default config;
