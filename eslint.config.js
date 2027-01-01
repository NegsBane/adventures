import js from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

// Globals for the Node maintenance scripts at the repo root. Declared inline rather than
// via the `globals` package, which is only present here as a transitive dependency.
const nodeScriptGlobals = {
    console: 'readonly',
    process: 'readonly',
    require: 'readonly',
    module: 'writable',
    exports: 'writable',
    __dirname: 'readonly',
    __filename: 'readonly',
    URL: 'readonly',
    Response: 'readonly',
    setTimeout: 'readonly',
};

// The playtest driver hands functions to the game page to run there (`page.evaluate`), so
// those use the page's own globals.
const pageGlobals = {
    document: 'readonly',
    window: 'readonly',
    Event: 'readonly',
    HTMLSelectElement: 'readonly',
    indexedDB: 'readonly',
};

export default [
    js.configs.recommended,
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            parser: tsparser,
            parserOptions: {
                ecmaVersion: 'latest',
                sourceType: 'module',
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        plugins: {
            '@typescript-eslint': tseslint,
            'react': react,
            'react-hooks': reactHooks,
            'react-refresh': reactRefresh,
        },
        settings: {
            react: {
                version: 'detect',
            },
        },
        rules: {
            // TypeScript-specific rules
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
            '@typescript-eslint/no-explicit-any': 'warn',

            // React rules
            'react/react-in-jsx-scope': 'off', // Not needed in React 17+
            'react/prop-types': 'off', // Using TypeScript for prop validation
            'react/jsx-uses-react': 'off', // Not needed in React 17+
            'react/jsx-uses-vars': 'error',
            'react/jsx-key': 'error',
            'react/no-unescaped-entities': 'warn',

            // React Hooks rules
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',

            // React Refresh
            'react-refresh/only-export-components': 'warn',

            // Code quality rules
            // no-console is off: this codebase logs deliberately throughout the
            // storage, sync and icon-generation layers as its debugging mechanism.
            'no-console': 'off',
            'no-debugger': 'error',
            'no-duplicate-imports': 'error',
            'prefer-const': 'error',
            'object-shorthand': 'error',

            // Disable rules that conflict with TypeScript
            'no-undef': 'off', // TypeScript handles this
            'no-unused-vars': 'off', // Use @typescript-eslint/no-unused-vars instead
        },
    },
    {
        files: ['**/*.js', '**/*.jsx', '**/*.cjs'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
        },
        rules: {
            // Match the convention used for TypeScript sources above.
            'no-unused-vars': ['error', {
                argsIgnorePattern: '^_',
                varsIgnorePattern: '^_',
                destructuredArrayIgnorePattern: '^_',
            }],
        },
    },
    // Node CommonJS maintenance scripts at the repo root.
    {
        files: ['**/*.cjs'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'commonjs',
            globals: nodeScriptGlobals,
        },
    },
    {
        files: ['tools/playtest/**/*.cjs'],
        languageOptions: {
            globals: { ...nodeScriptGlobals, ...pageGlobals },
        },
    },
    {
        ignores: [
            'dist/**',
            'release/**',
            'node_modules/**',
            'public/world/**',
            'native/**',
            // Copied from the engine as it is (tools/customization.cjs).
            'src/shared/customization/**',
            'tools/playtest/node_modules/**',
            'build/**',
            '*.config.js',
            '*.config.ts',
        ],
    },
];
