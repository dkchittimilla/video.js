/**
 * Remote XML Query Client
 *
 * 1. Connects to the XML server (SERVER_URL env var, default localhost:3000)
 * 2. Fetches and parses all XML files
 * 3. Launches an interactive CLI for querying the data
 *
 * Usage:
 *   node client.js           # interactive mode
 *   node client.js --demo    # runs canned demo queries and exits
 *
 * Interactive commands:
 *   list                          list loaded documents
 *   schema <file>                 show document structure
 *   query <tag> [key=value ...]   search across all documents
 *   file <doc> <tag> [key=value]  search within one document
 *   help                          show command reference
 *   exit                          quit
 */

const readline = require('readline');
const chalk = require('chalk');
const XmlFetcher = require('./lib/fetcher');
const XmlQueryTool = require('./lib/xml-query');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';

async function main() {
  console.log(chalk.cyan(`\nConnecting to XML server at ${SERVER_URL} …`));

  const fetcher = new XmlFetcher(SERVER_URL);
  const tool = new XmlQueryTool();

  let files;
  try {
    files = await fetcher.listFiles();
  } catch (err) {
    console.error(chalk.red('Connection failed:'), err.message);
    process.exit(1);
  }

  console.log(chalk.green(`Found ${files.length} XML file(s):`));
  files.forEach(f => console.log(`  ${chalk.yellow(f.name)}  (${f.size} bytes)`));

  console.log(chalk.cyan('\nFetching files …'));
  const xmlContents = await fetcher.fetchAll();
  tool.loadAll(xmlContents);
  console.log(chalk.green('All files loaded. Ready to query.\n'));

  if (process.argv.includes('--demo')) {
    runDemo(tool);
  } else {
    runCli(tool);
  }
}

// ── demo mode ─────────────────────────────────────────────────────────────────

function runDemo(tool) {
  const demos = [
    { label: 'All products',                  tag: 'product',  filters: {} },
    { label: 'Electronics only',              tag: 'product',  filters: { category: 'Electronics' } },
    { label: 'All employees',                 tag: 'employee', filters: {} },
    { label: 'Engineering department',        tag: 'employee', filters: { department: 'Engineering' } },
    { label: 'All orders',                    tag: 'order',    filters: {} },
    { label: 'Pending orders',                tag: 'order',    filters: { status: 'pending' } },
  ];

  console.log(chalk.bold('=== DEMO QUERIES ===\n'));
  for (const { label, tag, filters } of demos) {
    console.log(chalk.cyan(`Query: ${label}`) +
      (Object.keys(filters).length ? chalk.gray(` [${JSON.stringify(filters)}]`) : ''));
    const results = tool.query(tag, filters);
    if (!results.length) {
      console.log(chalk.gray('  (no results)'));
    } else {
      results.forEach(r => {
        console.log(chalk.gray(`  [${r.file}]`), JSON.stringify(r.data, null, 4)
          .split('\n').join('\n  '));
      });
    }
    console.log(chalk.gray('─'.repeat(60)));
  }
}

// ── interactive CLI ────────────────────────────────────────────────────────────

function runCli(tool) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const showHelp = () => {
    console.log(chalk.bold('\nAvailable commands:'));
    console.log('  list                           List loaded XML documents');
    console.log('  schema <file>                  Show the structure of a document');
    console.log('  query <tag> [key=val ...]      Search all documents for a tag');
    console.log('  file <doc> <tag> [key=val ...] Search within a specific document');
    console.log('  help                           Show this help');
    console.log('  exit                           Quit\n');
  };

  const handle = (input) => {
    const parts = input.trim().split(/\s+/);
    const cmd = parts[0];

    try {
      if (!cmd) {
        // no-op
      } else if (cmd === 'exit' || cmd === 'quit') {
        rl.close();
        return;
      } else if (cmd === 'help') {
        showHelp();
      } else if (cmd === 'list') {
        const docs = tool.listDocuments();
        console.log(chalk.green(`Loaded documents (${docs.length}):`));
        docs.forEach(d => console.log(`  ${chalk.yellow(d)}`));
      } else if (cmd === 'schema') {
        if (!parts[1]) return console.log(chalk.red('Usage: schema <filename>'));
        console.log(JSON.stringify(tool.schema(parts[1]), null, 2));
      } else if (cmd === 'query') {
        if (!parts[1]) return console.log(chalk.red('Usage: query <tag> [key=value ...]'));
        const tag = parts[1];
        const filters = parseFilters(parts.slice(2));
        const results = tool.query(tag, filters);
        printResults(results);
      } else if (cmd === 'file') {
        if (!parts[1] || !parts[2])
          return console.log(chalk.red('Usage: file <document> <tag> [key=value ...]'));
        const [, filename, tag] = parts;
        const filters = parseFilters(parts.slice(3));
        const results = tool.queryFile(filename, tag, filters);
        printResults(results);
      } else {
        console.log(chalk.red(`Unknown command: ${cmd}. Type 'help' for usage.`));
      }
    } catch (err) {
      console.error(chalk.red('Error:'), err.message);
    }

    rl.question(chalk.bold('> '), handle);
  };

  showHelp();
  rl.question(chalk.bold('> '), handle);
}

function parseFilters(parts) {
  const filters = {};
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq > 0) filters[part.slice(0, eq)] = part.slice(eq + 1);
  }
  return filters;
}

function printResults(results) {
  if (!results.length) {
    console.log(chalk.gray('No results found.'));
    return;
  }
  console.log(chalk.green(`${results.length} result(s):`));
  for (const { file, data } of results) {
    console.log(chalk.gray(`  [${file}]`));
    const lines = JSON.stringify(data, null, 2).split('\n');
    lines.forEach(l => console.log('    ' + l));
  }
}

main().catch(err => {
  console.error(chalk.red('Fatal:'), err.message);
  process.exit(1);
});
