/** Conventional Commits with a ticket or batch id at the end: [T07], [ED-06] or [B1]. */
const TICKET = /\[(T\d{2}|ED-\d{2}|B\d)\]$/

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'ticket-id': ({ header }) => [
          TICKET.test(header ?? ''),
          'the first line must end with a ticket id, for example [T07], [ED-06] or [B1]',
        ],
      },
    },
  ],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'refactor', 'test', 'docs', 'chore', 'ci', 'perf', 'style'],
    ],
    'ticket-id': [2, 'always'],
  },
}
