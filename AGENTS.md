# Repository Guidelines

## Project Structure

The site consists of static HTML, CSS, and JavaScript under `tools/`. Start at
`tools/index.html`, the searchable directory. Each page loads a matching script
from `tools/js/`. For example, `url-converter.html` uses `js/url-converter.js`.

Keep shared styles in `tools/css/global.css`. The reference pages share
`reference.css`. Check the page’s stylesheet links before editing styles.
When adding a tool, add a card to the directory and check that search finds it.

## Local Development

No build or dependency installation is required for the site. From the repository
root, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory tools`
and open [the directory](http://127.0.0.1:8000/).

`docker compose run --rm codex` starts the optional Codex development environment.
The Compose service mounts the repository at `/workspace` and runs the Codex CLI.

## Coding Style and Naming

Use two spaces per indentation level and lowercase, hyphenated filenames such as
`jwt-inspector.js`. Use camelCase for JavaScript functions and variables, double
quotes for strings, and semicolons. Prefer `const` unless reassignment is needed.
Keep event handlers in the page script. No formatter or linter is configured.

## Testing

Run `for file in tools/js/*.js; do node --check "$file" || exit 1; done`
to check script syntax. There is no automated test suite or coverage threshold.

Exercise changed pages in a browser at desktop and mobile widths. Check the
console for errors and verify empty, valid, and invalid inputs. For JWT changes,
use synthetic tokens, verify that discarding a draft restores the previous token,
and confirm that input data stays in the browser.

## Commits and Pull Requests

Recent commits use short lowercase subjects with a type or component prefix,
such as `dockerfile: change base image`. Follow that pattern for focused changes.

In pull requests, summarize the user-visible change, link related issues when
applicable, and list the checks performed. Include screenshots for layout changes.
