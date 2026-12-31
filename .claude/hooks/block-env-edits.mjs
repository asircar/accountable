// Claude Code runs this before it edits a file or runs a shell command. It
// blocks edits to .env, which holds the user's own keys. Exit code 2 blocks the
// call, and Claude reads the message.

import { readFileSync } from 'node:fs';
import path from 'node:path';

// .env as a word of its own, so not .env.example or process.env.
const ENV_IN_COMMAND = /(?<=^|[\s'"`/\\=:,;|&<>(){}])\.env(?![\w-]|\.\w)/i;

const { file_path: filePath, command } = JSON.parse(readFileSync(0, 'utf8')).tool_input;

if (filePath && path.basename(filePath).toLowerCase() === '.env') {
  block('Only the user edits .env. Tell them what to change in it.');
} else if (command && ENV_IN_COMMAND.test(command)) {
  block(
    "This command names .env, which only the user edits, and this hook can't tell reading it from changing it. " +
      'If .env needs a change, tell the user what to change. ' +
      'To write some other file or a commit message that only mentions .env, use the Write or Edit tool.',
  );
}

function block(message) {
  process.stderr.write(`${message}\n`);
  process.exitCode = 2;
}
