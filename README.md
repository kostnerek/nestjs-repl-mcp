# NestJS REPL MCP Server

A Model Context Protocol (MCP) server that enables interaction with NestJS REPL from AI assistants.

## Features

- List all NestJS projects in a workspace
- Run commands in NestJS REPL interactively
- Persistent REPL sessions per project
- Clean output formatting

## Installation

### From GitHub (npx)

```bash
npx github:kostnerek/nestjs-repl-mcp
```

### Local Development

```bash
npm install
npm run build
npm start
```

## Usage with VS Code

Add to your `.vscode/mcp.json`:

```json
{
  "servers": {
    "nestjs-repl": {
      "command": "npx",
      "args": [
        "-y",
        "github:kostnerek/nestjs-repl-mcp"
      ]
    }
  }
}
```

Or for local development:

```json
{
  "servers": {
    "nestjs-repl": {
      "command": "node",
      "args": [
        "/absolute/path/to/mcp/build/client.js"
      ]
    }
  }
}
```

## Available Tools

### `list_projects`
Lists all NestJS projects in a directory.

**Parameters:**
- `rootPath` (optional): Directory to search for NestJS projects

### `repl_command`
Execute a command in a NestJS REPL.

**Parameters:**
- `projectPath`: Absolute path to the NestJS project
- `command`: Command to execute in the REPL

**Example commands:**
- `get(AppService)`
- `await get(AppService).getHello()`
- `debug()`
- `methods`

## Requirements

- Node.js 16+
- NestJS projects with `start:repl` script configured

## License

ISC
