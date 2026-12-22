import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**', 'coverage/**', 'node_modules/**', 'public/**',
      'HarnessReferance/**', 'prototype/**', '.agent/**', '.agents/**', '.codestudio/**',
      'docs/**', 'openspec/**', 'scripts/**', '*.config.*', 'gulpfile.js',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.es2021 } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Existing code has many unused variables and explicit any. They are reported as warnings so the gate
      // blocks new real errors; clean them up in a separate task, then raise these to 'error'.
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      // Raw HTML from data is how stored XSS gets in (the README preview, 2026-12-16). Render text with JSX; where HTML is
      // truly needed, escape it first and disable this rule on that line with a reason.
      'no-restricted-syntax': ['error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Raw HTML can run injected scripts. Render text with JSX, or escape the HTML and disable this rule on the line with a reason.' },
        { selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]", message: 'Assigning innerHTML/outerHTML can run injected scripts. Use textContent or JSX.' },
        { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'insertAdjacentHTML can run injected scripts. Use JSX or textContent.' },
      ],
    },
  },
  {
    // Tests build and clear the page themselves (document.body.innerHTML = ''); no user data reaches them.
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': 'off' },
  },
);
