# Security

repo-garden only reads git history. It makes no network requests and sends nothing anywhere.

What it does to stay safe when you run it on a repo you cloned from elsewhere:

* It calls `git` directly, never through a shell, so file names and author names can't be run as commands.
* It turns off `core.fsmonitor`, external diff tools and textconv filters, so a repo's own config can't make git start other programs.
* It escapes every file path and name that goes into the SVG, so nothing in a repo can inject markup or scripts.

The GitHub Action passes its inputs to the script through environment variables, never by pasting them into the shell script, so an input can't run commands. It commits only the SVG file it generated.

## Reporting a vulnerability

Please don't open a public issue. Use [private vulnerability reporting](https://github.com/Lottup/repo-garden/security/advisories/new) on GitHub instead, and include the steps to reproduce it. I'll reply as soon as I can.
