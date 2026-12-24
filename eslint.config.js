import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist/', 'docs/', 'node_modules/', '.claude/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    // Hilfsskripte laufen in Node
    files: ['tools/**/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        Buffer: 'readonly',
        console: 'readonly',
        setTimeout: 'readonly',
        fetch: 'readonly',
        WebSocket: 'readonly',
      },
    },
  },
  {
    // Die Simulation muss deterministisch bleiben (siehe BAUPLAN.md, Abschnitt 2).
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'In sim/ nur rng.ts mit Seed verwenden.' },
        {
          object: 'Math',
          property: 'sin',
          message: 'In sim/ die Sinustabelle aus fixed.ts verwenden.',
        },
        {
          object: 'Math',
          property: 'cos',
          message: 'In sim/ die Sinustabelle aus fixed.ts verwenden.',
        },
        { object: 'Math', property: 'tan', message: 'In sim/ Festkomma-Mathe verwenden.' },
        { object: 'Math', property: 'atan2', message: 'In sim/ Festkomma-Mathe verwenden.' },
        { object: 'Math', property: 'sqrt', message: 'In sim/ eine ganzzahlige Wurzel verwenden.' },
        { object: 'Date', property: 'now', message: 'In sim/ gibt es keine Uhrzeit.' },
        { object: 'performance', property: 'now', message: 'In sim/ gibt es keine Uhrzeit.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: 'In sim/ gibt es keine Uhrzeit.' },
        { name: 'window', message: 'sim/ kennt kein DOM.' },
        { name: 'document', message: 'sim/ kennt kein DOM.' },
      ],
    },
  },
);
