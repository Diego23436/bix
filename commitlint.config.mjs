/** Conventional Commits with a ticket or batch id at the end: [T07], [ED-06] or [B1]. */
import { COMMIT_TYPES, TICKET_ID } from './scripts/commit-rules.ts'

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'ticket-id': ({ header }) => [
          TICKET_ID.test(header ?? ''),
          'the first line must end with a ticket id, for example [T07], [ED-06] or [B1]',
        ],
      },
    },
  ],
  rules: {
    'type-enum': [2, 'always', COMMIT_TYPES],
    'ticket-id': [2, 'always'],
  },
}
